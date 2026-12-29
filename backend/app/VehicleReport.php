<?php

namespace App;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class VehicleReport
{
    private const URL = 'https://api.avtovincod.ru/report';

    private const BLOCKS = 'gibdd,service,probeg,accidents';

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
                abort_unless($check->successful() && is_array($check->json()) && $check->json('success') && array_intersect(explode(',', self::BLOCKS), array_column($check->json('available', []), 'code')), 422);
            } catch (ConnectionException) {
                abort(503);
            }
            $value = Crypt::encryptString($token);
        }
        DB::table('workshop_settings')->insertOrIgnore(['id' => 1, 'defaults' => '{}']);
        DB::table('workshop_settings')->where('id', 1)->update(['provider_key' => $value]);

        return ['connected' => (bool) self::token()];
    }

    public static function latest(string $value): ?array
    {
        $record = DB::table('vehicle_reports')->where('identifier', $value)->orWhere('vin', $value)->orWhere('plate', $value)->latest('id')->first();

        return $record ? self::result($record) : null;
    }

    private static function result(object $record): array
    {
        return ['id' => $record->id, 'created' => $record->created_at] + json_decode($record->result, true);
    }

    public static function request(Request $request): array
    {
        $request->validate(['identifier' => 'required|string|max:30', 'mode' => 'required|in:quote,order,poll',
            'report' => 'required_if:mode,poll|integer|min:1', 'limit' => 'required_if:mode,order|numeric|decimal:0,2|between:0.01,100000',
            'reference' => 'required_if:mode,order|uuid']);
        $value = Workshop::identifier($request->input('identifier'));
        $token = self::token();
        abort_unless($token, 503);
        $mode = $request->input('mode');
        abort_if(in_array($value, ['Т000ТТ00', 'X7TEST00000000001'], true), 422);
        $pending = DB::table('report_requests')->where('identifier', $value);
        $http = Http::withToken($token)->connectTimeout(4)->timeout(20);
        $payload = [strlen($value) === 17 ? 'vin' : 'plate' => $value, 'blocks' => self::BLOCKS, 'wait' => 8];
        try {
            if ($mode === 'poll') {
                $saved = DB::table('vehicle_reports')->find($request->integer('report'));
                abort_unless($saved && in_array($value, [$saved->identifier, $saved->vin, $saved->plate], true), 404);
                $response = $http->get(self::URL, ['id' => $saved->provider_id, 'wait' => 8]);
            } elseif ($mode === 'quote') {
                if ($existing = $pending->first()) {
                    return ['retry' => true, 'limit' => (float) $existing->ceiling, 'fits' => true];
                }
                $response = $http->get(self::URL, $payload + ['dry_run' => 1]);
            } else {
                // A timeout may occur after the provider charged the account. Reuse the original key across sessions.
                DB::table('report_requests')->insertOrIgnore(['identifier' => $value, 'reference' => $request->input('reference'), 'ceiling' => $request->input('limit')]);
                $existing = $pending->first();
                abort_unless($existing && (float) $existing->ceiling === (float) $request->input('limit'), 409);
                $pending->where('reference', $existing->reference);
                $response = $http->withHeaders(['Idempotency-Key' => $existing->reference])->post(self::URL, $payload + ['max_cost' => $request->input('limit')]);
            }
        } catch (ConnectionException) {
            abort(503);
        }
        if (! $response->successful()) {
            if ($mode === 'order' && in_array($response->status(), [400, 402], true)) {
                $pending->delete();
            }
            abort(match ($response->status()) {
                400 => 422,402 => 402,429 => 429,default => 503
            });
        }
        $raw = $response->json();
        abort_unless(is_array($raw) && empty($raw['testMode']), 503);
        if ($mode === 'quote') {
            abort_unless(is_numeric($raw['cost']['estimate_max'] ?? null), 503);

            $unavailable = [];
            foreach ($raw['blocks'] ?? [] as $block) {
                if (($block['run'] ?? null) === 'never' && in_array($block['code'], explode(',', self::BLOCKS), true)) {
                    $unavailable[] = $block['code'];
                }
            }

            return ['unavailable' => $unavailable, 'limit' => (float) $raw['cost']['estimate_max'], 'fits' => $raw['cost']['fits'] ?? true];
        }
        abort_unless(! empty($raw['success']) && ! empty($raw['id']), 503);
        $result = self::project($raw);
        $row = ['vin' => $result['vehicle']['vin'] ?? null, 'plate' => $result['vehicle']['plate'] ?? null,
            'result' => json_encode($result, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)];
        $table = DB::table('vehicle_reports');
        $table->insertOrIgnore($row + ['provider_id' => $raw['id'], 'identifier' => $value, 'created_at' => now()]);
        $q = $table->where('provider_id', $raw['id']);
        $q->update($row);

        $saved = self::result($q->first());
        if ($mode === 'order') {
            $pending->delete();
        }

        return $saved;
    }

    // Keep technical data only. Registration documents and personal fields stay out of the portal.
    public static function project(array $raw): array
    {
        $vehicle = ['vin' => $raw['identifiers']['vin']['value'] ?? null, 'plate' => $raw['identifiers']['plate']['value'] ?? null];
        $sections = [];
        foreach ($raw['blocks'] ?? [] as $block) {
            abort_if(! empty($block['data']['testMode']), 422);
            $code = $block['code'];
            if (! in_array($code, explode(',', self::BLOCKS), true)) {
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
                $vehicle += array_intersect_key($record, array_flip(['model', 'year', 'color', 'powerHp', 'engineVolume']));
            }
            $sections[$code] = ['status' => $block['status'], 'rows' => array_map(fn ($r) => array_intersect_key($r, array_flip($fields)), $rows)];
        }

        return ['vehicle' => array_filter($vehicle), 'sections' => $sections, 'status' => $raw['status'], 'cost' => $raw['cost']['charged'] ?? null];
    }
}
