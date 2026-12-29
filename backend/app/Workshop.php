<?php

namespace App;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class Workshop
{
    public static function identifier(?string $value, ?string $type = null): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        $value = preg_replace('/[\s-]+/u', '', mb_strtoupper($value));
        $letters = array_combine(mb_str_split('АВЕКМНОРСТУХ'), str_split('ABEKMHOPCTYX'));
        if ($type === 'vin' || ($type === null && strlen(strtr($value, $letters)) === 17)) {
            $value = strtr($value, $letters);
            abort_unless(preg_match('/^[A-HJ-NPR-Z0-9]{17}$/D', $value), 422);
        } else {
            $value = strtr($value, array_flip($letters));
            abort_unless(preg_match('/^[АВЕКМНОРСТУХ]\d{3}[АВЕКМНОРСТУХ]{2}\d{2,3}$/uD', $value), 422);
        }

        return $value;
    }

    public function handle(Request $request, string $action)
    {
        $key = env($request->header('X-Role') === 'master' ? 'MASTER_KEY' : 'ADMIN_KEY');
        abort_unless($key && hash_equals($key, (string) $request->bearerToken()), 401);

        return match ($action) {
            'lookup' => $this->lookup($request),
            'decode' => $this->decode($request),
            'vehicle' => $this->save($request),
            'documents' => $this->documents($request),
            'settings' => $this->settings($request),
            'order' => $this->order($request),
        };
    }

    private function lookup(Request $request)
    {
        $input = $request->validate(['identifier' => 'required|string|max:30']);
        $value = self::identifier($input['identifier']);
        $field = strlen($value) === 17 ? 'vin' : 'plate';
        $vehicle = DB::table('vehicles')->where($field, $value)->first();
        $identifiers = $vehicle ? array_filter([$vehicle->vin, $vehicle->plate]) : [$value];
        $history = DB::table('visits')->where(function ($q) use ($identifiers) {
            $q->whereNull('vehicle_id')->whereIn('identifier', $identifiers);
        });
        if ($vehicle) {
            $history->orWhere('vehicle_id', $vehicle->id);
        }

        return [
            'vehicle' => $vehicle ?? [$field => $value],
            'history' => $history->orderByDesc('slot')->get(['id', 'slot', 'status', 'service', 'name', 'phone', 'note', 'work_order']),
            'plateApi' => (bool) env('AVC_TOKEN'),
        ];
    }

    private function decode(Request $request)
    {
        $input = $request->validate(['identifier' => 'required|string|max:30', 'type' => 'required|in:plate,vin']);
        $value = self::identifier($input['identifier'], $input['type']);
        try {
            if (strlen($value) !== 17) {
                abort_unless(env('AVC_TOKEN'), 503);
                $response = Http::withToken(env('AVC_TOKEN'))->connectTimeout(4)->timeout(48)
                    ->get('https://api.avtovincod.ru/gos2vin', ['plate' => $value]);
                abort_unless($response->successful(), 503);
                $v = $response->json();
                abort_unless(! empty($v['success']) && empty($v['testMode']), 404);

                return array_filter([
                    'model' => trim(($v['brand'] ?? '').' '.($v['model'] ?? '')),
                    'year' => $v['year'] ?? '', 'vin' => $v['vin'] ?? '',
                    'engine' => empty($v['enginePower']) ? '' : $v['enginePower'].' л.с.',
                ]);
            }
            // Mask the serial number. Only use decoded values as editable suggestions.
            $partial = substr($value, 0, 11).'******';
            $response = Http::connectTimeout(4)->timeout(10)
                ->get("https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/$partial", ['format' => 'json']);
            abort_unless($response->successful(), 503);
            $v = $response->json('Results.0');
            abort_if(empty($v['Make']), 404);
            $terms = [
                'Gasoline' => 'бензин', 'Diesel' => 'дизель', 'Electric' => 'электрический',
                'Automatic' => 'АКПП', 'Manual/Standard' => 'МКПП', 'Continuously Variable Transmission (CVT)' => 'вариатор',
                'AWD/All-Wheel Drive' => 'полный (AWD)', '4WD/4-Wheel Drive/4x4' => 'полный (4WD)',
                'FWD/Front-Wheel Drive' => 'передний', 'RWD/Rear-Wheel Drive' => 'задний',
                'Sport Utility Vehicle [SUV]/Multi-Purpose Vehicle [MPV]' => 'SUV / MPV',
                'Sport Utility Vehicle [SUV]/Multipurpose Vehicle [MPV]' => 'SUV / MPV',
                'Sedan/Saloon' => 'седан', 'Wagon' => 'универсал', 'Hatchback/Liftback/Notchback' => 'хэтчбек / лифтбек',
                'Coupe' => 'купе', 'Pickup' => 'пикап', 'Minivan' => 'минивэн',
            ];
            foreach (['FuelTypePrimary', 'TransmissionStyle', 'DriveType', 'BodyClass'] as $key) {
                $v[$key] = $terms[$v[$key] ?? ''] ?? $v[$key] ?? '';
            }

            return array_filter([
                'model' => trim($v['Make'].' '.($v['Model'] ?? '').' '.($v['Trim'] ?? '')),
                'year' => $v['ModelYear'] ?? '',
                'engine' => trim(implode(' ', array_filter([$v['EngineModel'] ?? '',
                    is_numeric($v['DisplacementL'] ?? '') ? round($v['DisplacementL'], 2).' л' : '',
                    $v['FuelTypePrimary'] ?? '', empty($v['EngineHP']) ? '' : $v['EngineHP'].' л.с.']))),
                'gearbox' => $v['TransmissionStyle'] ?? '', 'drive' => $v['DriveType'] ?? '',
                'body' => $v['BodyClass'] ?? '',
            ]);
        } catch (ConnectionException) {
            abort(503);
        }
    }

    private function save(Request $request)
    {
        $fields = $request->validate([
            'plate' => 'nullable|string|max:30|required_without:vin', 'vin' => 'nullable|string|max:30|required_without:plate',
            'model' => 'required|string|max:100', 'year' => 'nullable|integer|between:1886,'.(now()->year + 1),
            'mileage' => 'nullable|integer|between:0,9999999', 'memo' => 'nullable|string|max:2000',
            'engine' => 'nullable|string|max:150', 'gearbox' => 'nullable|string|max:100',
            'color' => 'nullable|string|max:80', 'body' => 'nullable|string|max:100', 'drive' => 'nullable|string|max:100',
        ]);
        $request->validate(['vehicle_id' => 'nullable|integer|min:1', 'visit' => 'nullable|integer|min:1', 'version' => 'required|integer|min:0']);
        foreach (['plate', 'vin'] as $k) {
            $fields[$k] = self::identifier($fields[$k] ?? null, $k);
        }

        return DB::transaction(function () use ($fields, $request) {
            if (DB::getDriverName() === 'pgsql') {
                DB::select('select pg_advisory_xact_lock(7813)');
            }
            $id = $request->integer('vehicle_id');
            foreach (['plate', 'vin'] as $k) {
                abort_if($fields[$k] && DB::table('vehicles')->where($k, $fields[$k])->where('id', '!=', $id)->exists(), 409);
            }
            if ($id) {
                $version = $request->integer('version');
                abort_unless(DB::table('vehicles')->where('id', $id)->where('version', $version)
                    ->update($fields + ['version' => $version + 1]), 409);
            } else {
                $id = DB::table('vehicles')->insertGetId($fields);
            }
            if ($visit = $request->integer('visit')) {
                $row = DB::table('visits')->lockForUpdate()->find($visit);
                abort_unless($row, 404);
                abort_if($row->vehicle_id && $row->vehicle_id != $id, 409);
                DB::table('visits')->where('id', $visit)->update(['vehicle_id' => $id, 'car' => $fields['model']]);
            }

            return ['id' => $id];
        });
    }

    private function settings(Request $request)
    {
        abort_if($request->header('X-Role') === 'master', 403);
        $values = $request->validate([
            'company' => 'required|string|max:500', 'payment' => 'nullable|string|max:500',
            'warranty' => 'nullable|string|max:1000', 'bank' => 'nullable|string|max:500',
        ]);
        DB::table('workshop_settings')->updateOrInsert(['id' => 1], ['defaults' => json_encode($values, JSON_THROW_ON_ERROR)]);

        return $values;
    }

    private function documents(Request $request)
    {
        $request->validate(['visit' => 'required|integer|min:1', 'document' => 'nullable|integer|min:1']);
        $q = DB::table('documents')->where('visit_id', $request->integer('visit'));
        if ($id = $request->integer('document')) {
            $doc = $q->find($id);
            abort_unless($doc, 404);

            return ['kind' => $doc->kind, 'order' => json_decode($doc->snapshot), 'revision' => $doc->revision];
        }

        return ['documents' => $q->orderByDesc('id')->get(['id', 'kind', 'revision', 'created_at'])];
    }

    private function order(Request $request)
    {
        $request->validate(['visit' => 'required|integer|min:1', 'revision' => 'required|integer|min:0',
            'kind' => 'sometimes|in:save,estimate,intake,inspection,contract,extra,invoice,done,release,warranty']);
        $kind = $request->input('kind', 'save');
        $order = $request->validate([
            'date' => 'required|date_format:Y-m-d', 'technician' => 'required|string|max:100',
            'company' => 'required|string|max:500', 'mileage' => 'nullable|integer|between:0,9999999',
            'condition' => 'nullable|string|max:1500', 'recommendations' => 'nullable|string|max:1500',
            'customer' => 'nullable|string|max:150', 'address' => 'nullable|string|max:300',
            'aggregates' => 'nullable|string|max:200', 'request' => 'nullable|string|max:1000',
            'deadline' => 'nullable|date_format:Y-m-d|after_or_equal:date', 'issued' => 'nullable|date_format:Y-m-d|after_or_equal:date',
            'payment' => 'nullable|string|max:500', 'warranty' => 'nullable|string|max:1000', 'bank' => 'nullable|string|max:500',
            'prepaid' => 'nullable|numeric|decimal:0,2|between:0,99999999',
            'equipment' => 'nullable|string|max:800', 'fuel' => 'nullable|string|max:40',
            'customerParts' => 'nullable|string|max:1500', 'returns' => 'nullable|string|max:1000',
            'approval' => 'nullable|string|max:800', 'comments' => 'nullable|string|max:1000',
            'priority' => 'sometimes|in:Планово,В ближайшее время,Срочно',
            'dueDate' => 'nullable|date_format:Y-m-d', 'dueMileage' => 'nullable|integer|between:0,9999999',
            'serviceId' => 'nullable|integer|min:0',
            'checks' => 'sometimes|array|list|max:20', 'checks.*' => 'array:area,result,note',
            'checks.*.area' => 'required|string|max:80', 'checks.*.result' => 'required|in:Не проверено,Исправно,Наблюдать,Требует ремонта',
            'checks.*.note' => 'nullable|string|max:300',
            'lines' => 'required|array|min:1|max:60|list', 'lines.*' => 'array:title,qty,price,group,ref,state,unit',
            'lines.*.group' => 'sometimes|in:Работа,Запчасть,Материал',
            'lines.*.ref' => 'nullable|string|max:80', 'lines.*.unit' => 'sometimes|in:шт.,л,кг,м,нормо-ч,компл.',
            'lines.*.state' => 'sometimes|in:Основная,На согласовании,Согласована,Отказ',
            'lines.*.title' => 'required|string|max:150', 'lines.*.qty' => 'required|numeric|decimal:0,3|between:0.001,999',
            'lines.*.price' => 'present|nullable|numeric|decimal:0,2|between:0,9999999',
        ]);

        $billed = array_filter($order['lines'], fn ($l) => in_array($l['state'] ?? 'Основная', ['Основная', 'Согласована'], true));
        if (in_array($kind, ['contract', 'invoice', 'done', 'release', 'warranty'])) {
            abort_if(! $billed || array_filter($billed, fn ($l) => $l['price'] === null), 422);
            abort_if(array_filter($billed, fn ($l) => ($l['state'] ?? '') === 'Согласована') && empty($order['approval']), 422);
        }
        if ($kind === 'extra') {
            $extra = array_filter($order['lines'], fn ($l) => ($l['state'] ?? '') === 'На согласовании');
            abort_if(! $extra || array_filter($extra, fn ($l) => $l['price'] === null), 422);
        }
        if ($kind === 'contract') {
            abort_if(empty($order['deadline']) || empty($order['payment']) || empty($order['address']), 422);
        }
        if ($kind === 'invoice') {
            abort_if(empty($order['bank']), 422);
        }
        if ($kind === 'warranty') {
            abort_if(empty($order['warranty']), 422);
        }

        return DB::transaction(function () use ($request, $order, $kind) {
            $visit = DB::table('visits')->lockForUpdate()->find($request->integer('visit'));
            abort_unless($visit, 404);
            abort_unless($visit->revision == $request->integer('revision'), 409);
            $vehicle = $visit->vehicle_id ? DB::table('vehicles')->find($visit->vehicle_id) : null;
            if ($vehicle) {
                unset($vehicle->memo);
            }
            $order['vehicle'] = $vehicle;
            $order['contact'] = ['phone' => $visit->phone, 'name' => $visit->name, 'car' => $visit->car,
                'identifier' => $visit->identifier, 'service' => $visit->service, 'note' => $visit->note];
            $order['created'] = now()->toDateString();
            $snapshot = json_encode($order, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
            if ($kind !== 'save') {
                DB::table('documents')->insert(['visit_id' => $visit->id, 'kind' => $kind, 'revision' => $visit->revision + 1,
                    'snapshot' => $snapshot, 'created_at' => now()]);
            }
            DB::table('visits')->where('id', $visit->id)->update([
                'work_order' => $snapshot,
                'revision' => $visit->revision + 1,
            ]);

            return ['order' => $order, 'revision' => $visit->revision + 1];
        });
    }
}
