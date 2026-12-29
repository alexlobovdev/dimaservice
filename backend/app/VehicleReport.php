<?php

namespace App;

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class VehicleReport
{
    private const URL = 'https://api.avtovincod.ru/report';

    private const LEGACY = 'gibdd,service,probeg,accidents';

    public static function token(): ?string
    {
        $key = DB::table('workshop_settings')->where('id', 1)->value('provider_key');

        return $key ? Crypt::decryptString($key) : env('AVC_TOKEN');
    }

    public static function configure(Request $request): array
    {
        abort_if($request->header('X-Role') === 'master', 403);
        $request->validate(['token' => 'required_without:disconnect|nullable|string|max:1000', 'disconnect' => 'sometimes|accepted']);
        $value = null;
        if (! $request->boolean('disconnect')) {
            $token = $request->input('token');
            try {
                $check = Http::withToken($token)->connectTimeout(4)->timeout(10)->get(self::URL, ['templates' => 1]);
                abort_unless($check->successful() && is_array($check->json()) && $check->json('success') && ! empty($check->json('available')), 422);
            } catch (ConnectionException) {
                abort(503);
            }
            $value = Crypt::encryptString($token);
        }
        DB::table('workshop_settings')->insertOrIgnore(['id' => 1, 'defaults' => '{}']);
        DB::table('workshop_settings')->where('id', 1)->update(['provider_key' => $value]);

        return ['connected' => (bool) self::token()];
    }

    private static function available($http): array
    {
        $response = $http->get(self::URL, ['templates' => 1]);
        abort_unless($response->successful() && $response->json('success') && is_array($response->json('available')), 503);
        $codes = array_values(array_unique(array_column($response->json('available'), 'code')));
        abort_unless($codes && count($codes) <= 60, 503);

        return $codes;
    }

    private static function records(string $value)
    {
        return DB::table('vehicle_reports')->where(function ($q) use ($value) {
            $q->where('identifier', $value)->orWhere('vin', $value)->orWhere('plate', $value);
        })->latest('id');
    }

    public static function latest(string $value): ?array
    {
        $record = self::records($value)->first(['id', 'created_at', 'result']);

        return $record ? self::result($record, $value) : null;
    }

    private static function result(object $record, string $value): array
    {
        $history = self::records($value)->get(['id', 'created_at']);

        return ['id' => $record->id, 'created' => $record->created_at, 'archive' => $history] + json_decode($record->result, true);
    }

    private static function checked($response): array
    {
        if (! $response->successful()) {
            abort(match ($response->status()) {
                400 => 422,402 => 402,404 => 404,429 => 429,default => 503
            });
        }
        $raw = $response->json();
        abort_unless(is_array($raw) && ! empty($raw['success']) && empty($raw['testMode']), 503);

        return $raw;
    }

    private static function quote($http, string $value, array $payload, bool $decode, ?int $source): array
    {
        $pending = DB::table('report_requests')->where('identifier', $value)->first();
        $lookup = $value;
        $plan = [];
        $fits = true;
        if ($pending) {
            $blocks = $pending->blocks ?? self::LEGACY;
            $lookup = $pending->lookup ?? $value;
            $limit = (float) $pending->ceiling;
            $reference = $pending->reference;
        } else {
            // A previously resolved VIN avoids another paid plate-to-VIN lookup.
            if ($source && $decode && isset($payload['plate'])) {
                $vin = self::records($value)->where('id', $source)->value('vin');
                abort_unless($vin, 422);
                $lookup = Workshop::identifier($vin, 'vin');
                unset($payload['plate']);
                $payload['vin'] = $lookup;
            }
            $codes = self::available($http);
            abort_if($decode && ! in_array('decode', $codes, true), 422);
            $blocks = $decode ? 'decode' : implode(',', $codes);
            $raw = self::checked($http->get(self::URL, $payload + ['blocks' => $blocks, 'dry_run' => 1]));
            abort_unless(! empty($raw['dry_run']) && is_numeric($raw['cost']['estimate_max'] ?? null), 503);
            $limit = (float) $raw['cost']['estimate_max'];
            $fits = (bool) ($raw['cost']['fits'] ?? true);
            $reference = (string) Str::uuid();
            foreach ($raw['blocks'] ?? [] as $b) {
                $plan[] = array_intersect_key($b, array_flip(['code', 'name', 'run', 'reason', 'price_max']));
            }
        }
        // Bind confirmation to the same identifier, sources, cost ceiling and retry key.
        $ticket = Crypt::encryptString(json_encode(compact('value', 'blocks', 'limit', 'reference', 'lookup') + ['until' => time() + 900], JSON_THROW_ON_ERROR));

        return compact('plan', 'fits', 'limit', 'ticket', 'lookup') + ['retry' => (bool) $pending, 'count' => count($plan) ?: count(explode(',', $blocks))];
    }

    public static function request(Request $request): array
    {
        $request->validate(['identifier' => 'required|string|max:30', 'mode' => 'required|in:quote,order,poll,read,details',
            'report' => 'required_if:mode,poll,read,details|integer|min:1', 'ticket' => 'required_if:mode,order|string|max:8192', 'scope' => 'sometimes|in:all,decode']);
        $value = Workshop::identifier($request->input('identifier'));
        $mode = $request->input('mode');
        if (in_array($mode, ['read', 'details', 'poll'], true)) {
            $saved = self::records($value)->find($request->integer('report'));
            abort_unless($saved, 404);
            if ($mode === 'read') {
                return self::result($saved, $value);
            }
            if ($mode === 'details') {
                abort_unless($saved->encrypted_response, 404);

                return ['raw' => Crypt::decryptString($saved->encrypted_response)];
            }
            if (! $saved->next_check && $saved->encrypted_response) {
                return self::result($saved, $value);
            }
        }
        $token = self::token();
        abort_unless($token, 503);
        abort_if(in_array($value, ['Т000ТТ00', 'X7TEST00000000001'], true), 422);
        $http = Http::withToken($token)->connectTimeout(4)->timeout(20);
        $payload = [strlen($value) === 17 ? 'vin' : 'plate' => $value, 'data' => 'full', 'wait' => 8];
        try {
            if ($mode === 'poll') {
                return self::refresh($saved, $value);
            }
            if ($mode === 'quote') {
                return self::quote($http, $value, $payload, $request->input('scope') === 'decode', $request->integer('report') ?: null);
            }
            try {
                $ticket = json_decode(Crypt::decryptString($request->input('ticket')), true);
            } catch (DecryptException) {
                abort(422);
            }
            abort_unless(($ticket['value'] ?? null) === $value && ($ticket['until'] ?? 0) >= time() && $ticket['limit'] >= 0, 422);
            $ref = $ticket['reference'];
            if ($existing = self::records($value)->where('reference', $ref)->first()) {
                return self::result($existing, $value);
            }
            DB::table('report_requests')->insertOrIgnore(['identifier' => $value, 'reference' => $ref, 'ceiling' => $ticket['limit'], 'blocks' => $ticket['blocks'], 'lookup' => $ticket['lookup']]);
            $pending = DB::table('report_requests')->where('identifier', $value)->where('reference', $ref);
            $existing = $pending->first();
            abort_unless($existing, 409);
            if ($existing->lookup && $existing->lookup !== $value) {
                unset($payload['plate']);
                $payload['vin'] = $existing->lookup;
            }
            $response = $http->withHeaders(['Idempotency-Key' => $ref])->post(self::URL, $payload + ['blocks' => $existing->blocks ?? self::LEGACY, 'max_cost' => (float) $existing->ceiling]);
            if (in_array($response->status(), [400, 402], true)) {
                $pending->delete();
            }
            $result = self::store($response, $value, null, $ref);
            $pending->delete();

            return $result;
        } catch (ConnectionException) {
            abort(503);
        }
    }

    // Read an already-issued provider ID only. The background worker never creates reports.
    public static function refresh(object $saved, string $value): array
    {
        $token = self::token();
        abort_unless($token, 503);
        $response = Http::withToken($token)->connectTimeout(4)->timeout(12)->get(self::URL, ['id' => $saved->provider_id, 'data' => 'full', 'wait' => 0]);

        return self::store($response, $value, $saved->provider_id);
    }

    private static function store($response, string $value, ?string $expected = null, ?string $reference = null): array
    {
        $raw = self::checked($response);
        abort_unless(! empty($raw['id']) && (! $expected || $expected === $raw['id']) && isset($raw['status'],$raw['blocks']), 503);
        $result = self::project($raw);
        $row = ['vin' => $result['vehicle']['vin'] ?? null, 'plate' => $result['vehicle']['plate'] ?? null,
            'result' => json_encode($result, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            'encrypted_response' => Crypt::encryptString($response->body()),
            'next_check' => $raw['status'] === 'running' ? now()->addSeconds(max(10, (int) ($raw['pollAfterSec'] ?? 10))) : null];
        $table = DB::table('vehicle_reports');
        $table->insertOrIgnore($row + ['provider_id' => $raw['id'], 'identifier' => $value, 'created_at' => now(), 'reference' => $reference]);
        $q = $table->where('provider_id', $raw['id']);
        // A delayed poll must not replace a final response with an incomplete one.
        (clone $q)->where(fn ($q) => $q->whereNotNull('next_check')->orWhereNull('encrypted_response'))->update($row);

        return self::result($q->first(), $value);
    }

    // Only the compact summary is used in the vehicle form. The full response is encrypted separately.
    public static function project(array $raw): array
    {
        $vehicle = ['vin' => $raw['identifiers']['vin']['value'] ?? null, 'plate' => $raw['identifiers']['plate']['value'] ?? null];
        $sections = [];
        $variants = [];
        foreach ($raw['blocks'] ?? [] as $block) {
            abort_if(! empty($block['data']['testMode']), 422);
            $code = $block['code'];
            if ($code === 'decode') {
                $variants = VehicleSpecs::variants($block['data'] ?? []);
            }
            if (! in_array($code, explode(',', self::LEGACY), true)) {
                $sections[$code] = ['name' => $block['name'] ?? $code, 'status' => $block['status'], 'rows' => []];

                continue;
            }
            $data = $block['data'] ?? [];
            $rows = $data['records'] ?? [];
            $fields = match ($code) {
                'gibdd' => ['from', 'to', 'personType'],
                'service' => ['date', 'city', 'type', 'description', 'mileage'],
                'probeg' => ['date_of_diagnosis', 'date_of_validity', 'car_mileage'],
                'accidents' => ['date', 'type', 'region', 'place', 'damageState', 'damageDescription'],
            };
            if ($code === 'gibdd') {
                $record = $data['record'] ?? [];
                $rows = $record['ownershipPeriods'] ?? [];
                $vehicle = array_filter($vehicle) + array_intersect_key($record, array_flip(['model', 'year', 'color', 'powerHp', 'engineVolume']));
            }
            $sections[$code] = ['status' => $block['status'], 'rows' => array_map(fn ($r) => array_intersect_key($r, array_flip($fields)), $rows)];
        }

        return ['vehicle' => VehicleSpecs::merge(array_filter($vehicle),$variants), 'variants' => $variants, 'completeData' => true, 'sections' => $sections, 'status' => $raw['status'], 'cost' => $raw['cost']['charged'] ?? null];
    }
}
