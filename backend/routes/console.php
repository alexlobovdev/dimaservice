<?php

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

Artisan::command('messages:send', function () {
    foreach (DB::table('outbox')->where('tries', '<', 5)->orderBy('id')->limit(20)->get() as $q) {
        $token = env($q->channel.'_TOKEN');
        $row = DB::table('outbox')->where('id', $q->id);
        try {
            $http = Http::timeout(8);
            $r = $q->channel === 'tg' ? $http->post("https://api.telegram.org/bot{$token}/sendMessage", ['text' => $q->msg, 'chat_id' => $q->dest]) : $http->withHeaders(['Authorization' => $token])->post('https://platform-api.max.ru/messages?user_id='.urlencode($q->dest), ['text' => $q->msg]);
            $r->throw();
            $row->delete();
        } catch (Throwable) {
            $row->increment('tries');
        }
    }
});
