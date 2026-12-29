<?php

use App\VehicleReport;
use App\VehicleSpecs;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpKernel\Exception\HttpException;

require __DIR__.'/backend/vendor/autoload.php';
$app = require __DIR__.'/backend/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
set_exception_handler(function (Throwable $e) {
    fwrite(STDERR, $e->getMessage().' in '.$e->getFile().':'.$e->getLine()."\n");
    exit(1);
});
if (DB::getDriverName() !== 'sqlite' || DB::connection()->getDatabaseName() !== ':memory:') {
    throw new RuntimeException('Only run this test with DB_CONNECTION=sqlite DB_DATABASE=:memory:');
}
$app->make(Kernel::class)->call('migrate', ['--force' => true]);
function checkReport(bool $ok): void
{
    if (! $ok) {
        throw new RuntimeException('Vehicle report contract failed at '.debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, 1)[0]['line']);
    }
}
Http::preventStrayRequests();
$partial = ['success' => 1, 'status' => 'running', 'id' => 'rp_demo', 'identifiers' => ['vin' => ['value' => '5UXWX7C5XBA000000']], 'blocks' => []];
$variant = ['brand' => 'LADA', 'model' => 'Vesta', 'drive' => 'FWD', 'body' => 'SDN', 'transmission' => ['name' => '5MT', 'text' => 'механика', 'speeds' => 5], 'engine' => ['volumeCcm' => 1596, 'powerPs' => 106]];
$complete = array_replace($partial, ['status' => 'done', 'blocks' => [
    ['code' => 'decode', 'status' => 'done', 'data' => ['variants' => [$variant]]],
    ['code' => 'future_source', 'name' => 'Дополнительная проверка', 'status' => 'done', 'data' => ['unknown' => 'secret']],
    ['code' => 'gibdd', 'status' => 'done', 'data' => ['record' => ['model' => 'BMW X3', 'sts' => ['num' => 'secret'], 'ownershipPeriods' => [['from' => '2025-01-12', 'personType' => 'Физическое лицо']]]]],
    ['code' => 'service', 'status' => 'done', 'data' => ['records' => [['date' => '2026-01-01', 'mileage' => 25000, 'type' => 'ТО', 'other' => 'secret']]]],
    ['code' => 'probeg', 'status' => 'done', 'data' => ['records' => [['car_mileage' => 15000]]]],
    ['code' => 'accidents', 'status' => 'not_found', 'data' => []],
]]);
$available = ['success' => 1, 'available' => array_map(fn ($b) => ['code' => $b['code']], $complete['blocks'])];
$plan = ['success' => 1, 'dry_run' => true, 'cost' => ['estimate_max' => 50, 'fits' => true], 'blocks' => array_map(fn ($b) => $b + ['run' => $b['code'] === 'probeg' ? 'never' : 'now'], $available['available'])];
Http::fake(['api.avtovincod.ru/report*' => Http::sequence()->push($available)->push($available)->push($plan)->push([], 503)->push($partial, 202)->push($complete)->push($available)->push($plan)]);
$input = fn ($b) => Request::create('/', 'POST', $b + ['identifier' => 'A123BC72']);
VehicleReport::configure($input(['token' => 'demo_credential']));
checkReport(VehicleReport::token() === 'demo_credential' && DB::table('workshop_settings')->value('provider_key') !== 'demo_credential');
$quote = VehicleReport::request($input(['mode' => 'quote']));
checkReport($quote['limit'] === 50.0 && $quote['count'] === 6 && $quote['plan'][4]['run'] === 'never');
$order = ['mode' => 'order', 'ticket' => $quote['ticket']];
try {
    VehicleReport::request($input($order + ['identifier' => 'В234ХХ72']));
    checkReport(false);
} catch (HttpException $e) {
    checkReport($e->getStatusCode() === 422);
}
try {
    VehicleReport::request($input($order));
    checkReport(false);
} catch (HttpException $e) {
    checkReport($e->getStatusCode() === 503);
}
$retry = VehicleReport::request($input(['mode' => 'quote']));
checkReport($retry['retry']);
$created = VehicleReport::request($input(['mode' => 'order', 'ticket' => $retry['ticket']]));
$request = Http::recorded()[3][0];
checkReport(Http::recorded()[4][0]->hasHeader('Idempotency-Key', $request->header('Idempotency-Key')[0]) && ! DB::table('report_requests')->exists());
checkReport($request['max_cost'] == 50 && $request['plate'] === 'А123ВС72' && $request['data'] === 'full' && $request['blocks'] === implode(',', array_column($available['available'], 'code')));
checkReport(DB::table('vehicle_reports')->whereNotNull('next_check')->exists());
DB::table('vehicle_reports')->update(['next_check' => now()->subMinute()]);
$app->make(Kernel::class)->call('reports:sync');
$report = VehicleReport::request($input(['mode' => 'read', 'report' => $created['id']]));
checkReport($report['status'] === 'done' && $report['sections']['probeg']['rows'][0]['car_mileage'] === 15000);
checkReport($report['vehicle']['gearbox'] === '5MT · механика · 5 ст.' && $report['vehicle']['drive'] === 'передний (FWD)');
checkReport(VehicleReport::latest('5UXWX7C5XBA000000') == $report && ! str_contains(json_encode($report), 'secret'));
checkReport(DB::table('vehicle_reports')->count() === 1 && ! DB::table('vehicle_reports')->whereNotNull('next_check')->exists());
checkReport(! str_contains(DB::table('vehicle_reports')->value('encrypted_response'), 'secret'));
$details = VehicleReport::request($input(['mode' => 'details', 'report' => $created['id']]));
checkReport(json_decode($details['raw'], true) === $complete);
checkReport(VehicleReport::request($input($order)) == $report);
checkReport(Http::recorded()[5][0]->method() === 'GET' && Http::recorded()[5][0]['id'] === 'rp_demo');
VehicleReport::request($input(['mode' => 'quote', 'scope' => 'decode', 'report' => $created['id']]));
checkReport(Http::recorded()[7][0]['blocks'] === 'decode' && Http::recorded()[7][0]['vin'] === '5UXWX7C5XBA000000' && ! isset(Http::recorded()[7][0]['plate']));
$multiple = VehicleSpecs::merge([], VehicleSpecs::variants(['variants' => [$variant, ['transmission' => ['code' => 'AT'], 'drive' => 'FWD']]]));
checkReport(! isset($multiple['gearbox']) && $multiple['drive'] === 'передний (FWD)');
echo "All sources, encrypted archive, retry, background refresh and gearbox tests passed.\n";
