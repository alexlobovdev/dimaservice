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
            $r = $q->channel === 'tg' ? $http->post("https://api.telegram.org/bot{$token}/sendMessage", ['text' => $q->msg, 'chat_id' => $q->dest]) : $http->withHeaders(['Authorization' => $token])->post('https://platform-api2.max.ru/messages?user_id='.urlencode($q->dest), ['text' => $q->msg]);
            $r->throw();
            $row->delete();
        } catch (Throwable) {
            $row->increment('tries');
        }
    }
});

Artisan::command('messages:connect',function(){
    $secret=env('HOOK_SECRET');
    if (!$secret) return 1;
    foreach(['tg','mx'] as $k){
        $token=env($k.'_TOKEN');
        if (!$token || !env($k.'_URL')) continue;
        $url="https://dimaservice.ru/api/hook/$k";
        try{
            $r=$k==='tg'
                ? Http::timeout(15)->post("https://api.telegram.org/bot{$token}/setWebhook",['url'=>$url,'secret_token'=>$secret,'allowed_updates'=>['message']])
                : Http::timeout(15)->withHeaders(['Authorization'=>$token])->post('https://platform-api2.max.ru/subscriptions',['url'=>$url,'secret'=>$secret,'update_types'=>['bot_started']]);
            $r->throw();
            $this->info("$k connected");
        }catch(Throwable){
            $this->error("$k connection failed");
            return 1;
        }
    }
    return 0;
});
