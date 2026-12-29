<?php

use App\Portal;
use App\Staff;
use App\Workshop;
use Illuminate\Support\Facades\Route;

Route::get('catalog', [Portal::class, 'catalog']);
Route::post('book', [Portal::class, 'book'])->middleware('throttle:12,10,book');
Route::post('hook/{channel}', [Portal::class, 'hook']);
Route::post('{action}', [Portal::class, 'admin'])->whereIn('action', ['manage', 'service', 'status'])->middleware('throttle:120,1,staff');
Route::post('client/{mode}', [Portal::class, 'client'])->whereIn('mode', ['login', 'register', 'history', 'logout', 'resolve'])->middleware('throttle:30,5,client');
Route::post('workshop/{action}', [Workshop::class, 'handle'])
    ->whereIn('action', ['lookup', 'decode', 'vehicle', 'order', 'settings', 'documents', 'provider', 'report'])->middleware('throttle:60,1,workshop');
Route::post('staff/{mode}', [Staff::class, 'access'])->whereIn('mode', ['login', 'activate', 'logout'])->middleware('throttle:15,5,access');
Route::post('team/{action}', [Staff::class, 'team'])->whereIn('action', ['list', 'invite', 'reset', 'disable'])->middleware('throttle:30,1,team');
