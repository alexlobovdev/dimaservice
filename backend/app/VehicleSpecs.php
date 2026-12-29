<?php

namespace App;

class VehicleSpecs
{
    private static function join(array $parts, string $glue = ' · '): string
    {
        return implode($glue, array_unique(array_filter($parts, fn ($part) => is_scalar($part) && trim((string) $part) !== '')));
    }

    public static function variants(array $data): array
    {
        $result = [];
        foreach ($data['variants'] ?? [] as $v) {
            if (! is_array($v)) {
                continue;
            }
            $t = $v['transmission'] ?? [];
            $e = $v['engine'] ?? [];
            $gearbox = is_array($t) ? self::join([$t['name'] ?? $t['code'] ?? null, $t['text'] ?? null, isset($t['speeds']) ? $t['speeds'].' ст.' : null]) : $t;
            $drive = $v['drive'] ?? '';
            $body = $v['body'] ?? '';
            $variant = array_filter([
                'title' => $v['title'] ?? null,
                'model' => self::join([$v['brand'] ?? null, $v['model'] ?? null], ' '),
                'year' => $v['years']['model'] ?? null,
                'gearbox' => $gearbox,
                'drive' => match ($drive) {
                    'FWD' => 'передний (FWD)','RWD' => 'задний (RWD)','AWD','4WD' => 'полный ('.$drive.')',default => $drive
                },
                'body' => match ($body) {
                    'SDN' => 'седан','HB' => 'хэтчбек','WGN' => 'универсал',default => $body
                },
                'engine' => is_array($e) ? self::join([$e['series'] ?? null, isset($e['volumeCcm']) ? $e['volumeCcm'].' см³' : (isset($e['volumeL']) ? $e['volumeL'].' л' : null), $e['fuelText'] ?? null, isset($e['powerPs']) ? $e['powerPs'].' л.с.' : null]) : $e,
                'generation' => $v['generation'] ?? null,
                'modification' => $v['modification'] ?? null,
                'matched' => ($v['registrationMatch'] ?? false) === true,
            ], fn ($x) => is_scalar($x) && $x !== '' && $x !== false);
            if ($variant) {
                $result[] = $variant;
            }
        }

        return $result;
    }

    public static function merge(array $vehicle, array $variants): array
    {
        $matched = array_values(array_filter($variants, fn ($v) => ! empty($v['matched'])));
        $candidates = count($matched) === 1 ? $matched : $variants;
        // Only suggest values shared by all candidate variants.
        foreach (['model', 'year', 'engine', 'gearbox', 'drive', 'body', 'generation', 'modification'] as $field) {
            $values = array_unique(array_map(fn ($v) => $v[$field] ?? null, $candidates));
            if (count($values) === 1 && ! empty($values[0])) {
                $vehicle[$field] ??= $values[0];
            }
        }

        return $vehicle;
    }
}
