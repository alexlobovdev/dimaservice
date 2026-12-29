<?php

namespace App;

use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class Portal
{
    private function channels()
    {
        return array_values(array_filter(['tg', 'mx'], fn ($k) => env($k.'_TOKEN') && env($k.'_URL')));
    }

    private function notify($v, $only = null)
    {
        $msg = "DimaService №{$v->id} · {$v->status}\n{$v->service} · {$v->slot} (Тюмень)";
        foreach ($this->channels() as $channel) {
            if ($only && $only !== $channel) {
                continue;
            }
            $dest = $v->$channel;
            if ($dest) {
                DB::table('outbox')->insert(compact('channel', 'dest', 'msg'));
            }
            if (! $only && ($dest = env($channel.'_ADMIN'))) {
                DB::table('outbox')->insert(['channel' => $channel, 'dest' => $dest, 'msg' => $msg."\n{$v->name} {$v->phone} · {$v->car}\n{$v->note}"]);
            }
        }
    }

    public function hook(Request $r, string $channel)
    {
        $tg = $channel === 'tg';
        abort_unless(in_array($channel, $this->channels(), true) && env('HOOK_SECRET') && hash_equals(env('HOOK_SECRET'), (string) $r->header($tg ? 'X-Telegram-Bot-Api-Secret-Token' : 'X-Max-Bot-Api-Secret')), 403);
        if ($tg) {
            if ($r->input('message.chat.type') !== 'private' || ! preg_match('/^\/start ([a-f0-9-]+)$/', (string) $r->input('message.text'), $matches)) {
                return [];
            }
            $code = $matches[1];
            $id = $r->input('message.chat.id');
        } else {
            if ($r->update_type !== 'bot_started') {
                return [];
            }
            $code = $r->payload;
            $id = $r->input('user.user_id');
        }
        if ($id && is_string($code) && Str::isUuid($code)) {
            $q = DB::table('visits')->where('code', $code);
            if ((clone $q)->whereNull($channel)->update([$channel => (string) $id])) {
                $this->notify($q->first(), $channel);
            }
        }

        return [];
    }

    private function item(int $id)
    {
        return $id ? DB::table('services')->where('active', 1)->find($id) : (object) ['title' => 'Диагностика по симптомам', 'minutes' => 60];
    }

    private function slots($minutes, $exclude = 0)
    {
        $start = now()->startOfDay();
        $busy = DB::table('visits')->where('id', '!=', $exclude)->where('status', '!=', 'Отменена')->where('slot', '>=', $start->toDateString())->get()->groupBy(fn ($v) => substr($v->slot, 0, 10));
        $result = [];
        for ($i = 0; $i < 30; $i++) {
            $day = $start->copy()->addDays($i)->toDateString();
            for ($m = 600; $m + $minutes <= 1320; $m += 30) {
                $slot = sprintf('%s %02d:%02d', $day, intdiv($m, 60), $m % 60);
                $t = strtotime($slot);
                if ($t <= time()) {
                    continue;
                }
                foreach ($busy[$day] ?? [] as $v) {
                    $a = strtotime($v->slot);
                    if ($t < $a + 60 * $v->minutes && $a < $t + 60 * $minutes) {
                        continue 2;
                    }
                }
                $result[] = $slot;
            }
        }

        return $result;
    }

    public function catalog(Request $r)
    {
        $services = DB::table('services')->where('active', 1)->orderBy('id')->get();
        foreach ($services as $service) {
            $service->url = '/uslugi/'.Str::slug($service->title, '-', 'ru').'-'.$service->id;
            $service->group = '/razdel/'.(Str::slug($service->category, '-', 'ru') ?: md5($service->category));
        }

        return ['services' => $services, 'slots' => $r->boolean('list') ? [] : $this->slots($this->item($r->integer('id'))?->minutes ?? 60)];
    }

    private function lock()
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::select('select pg_advisory_xact_lock(7812)');
        }
    }

    private function account(Request $r)
    {
        return DB::table('accounts')->where('token', hash('sha256', (string) $r->bearerToken()))
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))->first();
    }

    public function client(Request $r, string $mode)
    {
        $token = Str::random(48);
        $digest = hash('sha256', $token);
        if (in_array($mode, ['register', 'login'])) {
            $r->validate(['email' => 'required|email|max:160', 'password' => 'required|string|min:8|max:72']);
            $email = strtolower($r->email);
            if ($mode === 'register') {
                $values = ['email' => $email, 'password' => password_hash($r->password, PASSWORD_DEFAULT),
                    'token' => $digest, 'expires_at' => now()->addDays(30)];
                try {
                    if ($r->bearerToken()) {
                        $guest = $this->account($r);
                        abort_unless($guest && ! $guest->email, 401);
                        abort_unless(DB::table('accounts')->where('id', $guest->id)->where('token', $guest->token)
                            ->whereNull('email')->update($values), 409);
                    } else {
                        DB::table('accounts')->insert($values);
                    }
                } catch (UniqueConstraintViolationException) {
                    abort(409);
                }
            } else {
                $a = DB::table('accounts')->where('email', $email)->first();
                abort_unless($a && password_verify($r->password, $a->password), 401);
                DB::table('accounts')->where('id', $a->id)->update(['token' => $digest, 'expires_at' => now()->addDays(30)]);
            }

            return compact('token');
        }
        $a = $this->account($r);
        abort_unless($a, 401);
        if ($mode === 'logout') {
            if ($a->email) {
                DB::table('accounts')->where('id', $a->id)->update(['token' => $digest]);
            }

            return [];
        }

        if ($mode === 'resolve') {
            $r->validate(['visit' => 'required|integer', 'revision' => 'required|integer', 'resolved' => 'required|boolean']);
            $owned = DB::table('visits')->where('account_id', $a->id)->where('status', 'Выполнена')->where('id', $r->integer('visit'));
            $report = DB::table('documents')->whereIn('visit_id', $owned->select('id'))->where('kind', 'done')->latest('id')->first();
            abort_unless($report && $report->revision == $r->integer('revision'), 404);
            DB::table('documents')->where('id', $report->id)->update(['resolved_at' => $r->boolean('resolved') ? now() : null]);

            return [];
        }
        $visits = DB::table('visits')->where('account_id', $a->id)->orderByDesc('slot')
            ->get(['id', 'service', 'slot', 'status', 'name', 'phone', 'car', 'minutes', 'note', 'identifier', 'vehicle_id']);
        // Only publish customer-facing recommendations from a generated completion act.
        $reports = DB::table('documents')->where('kind', 'done')
            ->whereIn('visit_id', $visits->where('status', 'Выполнена')->pluck('id'))
            ->orderBy('id')->get(['visit_id', 'snapshot', 'revision', 'resolved_at'])->keyBy('visit_id');
        foreach ($visits as $visit) {
            if ($report = $reports->get($visit->id)) {
                $order = json_decode($report->snapshot, true);
                $visit->report = array_intersect_key($order, array_flip([
                    'recommendations', 'priority', 'dueDate', 'dueMileage', 'serviceId', 'mileage', 'warranty', 'issued', 'created',
                ]));
                $visit->report['revision'] = $report->revision;
                $visit->report['resolved'] = $report->resolved_at !== null;
                $visit->report['lines'] = array_values(array_filter($order['lines'], fn ($line) => in_array($line['state'] ?? 'Основная', ['Основная', 'Согласована'], true)));
                $visit->report['checks'] = array_values(array_filter($order['checks'] ?? [], fn ($check) => $check['result'] !== 'Не проверено'));
                $visit->identifier = $order['vehicle']['plate'] ?? $visit->identifier;
            }
        }

        return ['email' => $a->email, 'visits' => $visits];
    }

    public function book(Request $r)
    {
        $b = $r->validate(['id' => 'required|integer|min:0', 'slot' => 'required|date_format:Y-m-d H:i', 'name' => 'required|string|max:100', 'car' => 'required|string|max:100', 'identifier' => 'nullable|string|max:30', 'note' => 'nullable|string|max:500', 'phone' => 'required|string|max:25']);
        abort_unless(preg_match('/^(?:7|8)?(\d{10})$/', preg_replace('/\D/', '', $b['phone']), $match), 422);
        $b['identifier'] = Workshop::identifier($b['identifier'] ?? null);
        $b['phone'] = '+7'.$match[1];

        return DB::transaction(function () use ($b, $r) {
            $this->lock();
            $item = $this->item($b['id']);
            abort_unless($item, 422);
            unset($b['id']);
            abort_unless(in_array($b['slot'], $this->slots($item->minutes), true), 409);
            $account = $this->account($r);
            $token = null;
            abort_if($r->bearerToken() && ! $account, 401);
            if (! $account) {
                $token = Str::random(40);
                $b['account_id'] = DB::table('accounts')->insertGetId(['token' => hash('sha256', $token)]);
            } else {
                $b['account_id'] = $account->id;
            }
            $code = (string) Str::uuid();
            $id = DB::table('visits')->insertGetId($b + ['code' => $code, 'service' => $item->title, 'minutes' => $item->minutes]);
            $this->notify(DB::table('visits')->find($id));

            return ['token' => $token, 'id' => $id, 'links' => array_map(fn ($k) => [$k, env($k.'_URL').'?start='.$code], $this->channels())];
        });
    }

    public function admin(Request $r, string $action)
    {
        $master = $r->header('X-Role') === 'master';
        $key = env($master ? 'MASTER_KEY' : 'ADMIN_KEY');
        abort_unless($key && hash_equals($key, (string) $r->bearerToken()), 401);
        abort_if($master && $action === 'service', 403);
        if ($action === 'service') {
            $id = $r->integer('id');
            $b = $r->validate(['title' => 'required|string|max:150|unique:services,title,'.$id, 'category' => 'required|string|max:100', 'minutes' => 'required|integer|min:1|max:600', 'details' => 'nullable|string|max:500', 'price' => 'nullable|string|max:100']);
            $b['active'] = (int) $r->boolean('active');
            $q = DB::table('services');
            $id ? $q->where('id', $id)->update($b) : $q->insert($b);
        }
        if ($action === 'status') {
            DB::transaction(function () use ($r) {
                $this->lock();
                $r->validate(['id' => 'required|integer', 'status' => 'required|in:Новая,Подтверждена,В работе,Выполнена,Отменена']);
                $v = DB::table('visits')->find($r->id);
                abort_unless($v, 404);
                if ($v->status === $r->status) {
                    return;
                }
                if ($v->status === 'Отменена') {
                    abort_unless(in_array($v->slot, $this->slots($v->minutes, $v->id)), 409);
                }
                $v->status = $r->status;
                DB::table('visits')->where('id', $v->id)->update(['status' => $v->status]);
                $this->notify($v);
            });
        }
        $visits = DB::table('visits')->orderBy('slot', $master ? 'asc' : 'desc')
            ->get(['id', 'service', 'minutes', 'slot', 'name', 'phone', 'car', 'note', 'status', 'identifier', 'vehicle_id', 'work_order', 'revision']);
        $vehicles = DB::table('vehicles')->whereIn('id', $visits->pluck('vehicle_id')->filter()->unique())
            ->get(['id', 'plate', 'vin', 'mileage', 'model', 'year', 'color'])->keyBy('id');
        foreach ($visits as $visit) {
            $visit->vehicle = $vehicles->get($visit->vehicle_id);
        }
        $defaults = json_decode(DB::table('workshop_settings')->where('id', 1)->value('defaults') ?? '{}');
        if ($master) {
            return compact('visits', 'defaults');
        }

        return ['connected' => (bool) VehicleReport::token(), 'defaults' => $defaults, 'services' => DB::table('services')->orderBy('id')->get(), 'visits' => $visits,
            'channels' => $this->channels(), 'failed' => DB::table('outbox')->where('tries', '>=', 5)->count()];
    }
}
