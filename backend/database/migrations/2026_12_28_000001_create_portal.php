<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('services', function ($t) {
            $t->id();
            $t->string('title')->unique();
            $t->string('category');
            $t->integer('minutes');
            $t->text('details')->nullable();
            $t->string('price')->nullable();
            $t->integer('active')->default(1);
        });
        foreach (json_decode(file_get_contents(database_path('catalog.json')), true) as [$title,$category,$minutes,$price,$details]) {
            DB::table('services')->insert(compact('title', 'category', 'minutes', 'price', 'details'));
        }
        Schema::create('visits', function ($t) {
            $t->id();
            $t->uuid('code')->unique();
            $t->integer('minutes');
            foreach (['service', 'slot', 'name', 'phone', 'car'] as $key) {
                $t->string($key);
            }
            $t->text('note')->nullable();
            $t->string('status')->default('Новая');
            $t->string('tg')->nullable();
            $t->string('mx')->nullable();
        });
        Schema::create('outbox', function ($t) {
            $t->id();
            $t->string('channel');
            $t->string('dest');
            $t->text('msg');
            $t->integer('tries')->default(0);
        });
    }
};
