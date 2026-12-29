<?php

use App\VehicleReport;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

require __DIR__.'/backend/vendor/autoload.php';
$app = require __DIR__.'/backend/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (DB::getDriverName() !== 'sqlite' || DB::connection()->getDatabaseName() !== ':memory:') {
    throw new RuntimeException('Only run this test with DB_CONNECTION=sqlite DB_DATABASE=:memory:');
}
$app->make(Kernel::class)->call('migrate', ['--force' => true]);
function checkReport(bool $ok): void
{
    if (! $ok) {
        throw new RuntimeException('Vehicle report contract failed');
    }
}
Http::preventStrayRequests();
$partial = ['success' => 1, 'status' => 'running', 'id' => 'rp_demo', 'identifiers' => ['vin' => ['value' => '5UXWX7C5XBA000000']], 'blocks' => []];
$complete = array_replace($partial, ['status' => 'done', 'blocks' => [
    ['code' => 'gibdd', 'status' => 'done', 'data' => ['record' => ['model' => 'BMW X3', 'sts' => ['num' => 'secret'], 'ownershipPeriods' => [['from' => '2025-01-12', 'personType' => 'Физическое лицо']]]]],
    ['code' => 'service', 'status' => 'done', 'data' => ['records' => [['date' => '2026-01-01', 'mileage' => 25000, 'type' => 'ТО', 'other' => 'secret']]]],
    ['code' => 'probeg', 'status' => 'done', 'data' => ['records' => [['car_mileage' => 15000]]]],
    ['code' => 'accidents', 'status' => 'not_found', 'data' => []],
]]);
Http::fake(['api.avtovincod.ru/report*' => Http::sequence()
    ->push(['success' => 1, 'available' => [['code' => 'service']]])->push(['cost' => ['estimate_max' => 50, 'fits' => true], 'blocks' => [['code' => 'probeg', 'run' => 'never']]])->push([], 503)->push($partial, 202)->push($complete)]);
$input = fn ($b) => Request::create('/', 'POST', $b + ['identifier' => 'A123BC72']);
VehicleReport::configure($input(['token' => 'demo_credential']));
checkReport(VehicleReport::token() === 'demo_credential' && DB::table('workshop_settings')->value('provider_key') !== 'demo_credential');
$quote = VehicleReport::request($input(['mode' => 'quote']));
checkReport($quote['limit'] === 50.0 && $quote['unavailable'] === ['probeg']);
$ref = '2b5de42a-8d74-4466-bdbf-f24c79acc822';
try {
    VehicleReport::request($input(['mode' => 'order', 'reference' => $ref, 'limit' => 50]));
    checkReport(false);
} catch (HttpException $e) {
    checkReport($e->getStatusCode() === 503);
}
checkReport(VehicleReport::request($input(['mode' => 'quote']))['retry']);
$created = VehicleReport::request($input(['mode' => 'order', 'reference' => (string) Str::uuid(), 'limit' => 50]));
checkReport(Http::recorded()[3][0]->hasHeader('Idempotency-Key', $ref) && ! DB::table('report_requests')->exists());
$report = VehicleReport::request($input(['mode' => 'poll', 'report' => $created['id']]));
checkReport($report['status'] === 'done' && $report['sections']['probeg']['rows'][0]['car_mileage'] === 15000);
checkReport(VehicleReport::latest('5UXWX7C5XBA000000') === $report && ! str_contains(json_encode($report), 'secret'));
checkReport(DB::table('vehicle_reports')->count() === 1);
$request = Http::recorded()[2][0];
checkReport($request->hasHeader('Idempotency-Key', $ref) && $request['max_cost'] === 50 && $request['plate'] === 'А123ВС72');
echo "Report integration passed with simulated provider responses.\n";
