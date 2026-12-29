<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vehicles', function ($t) {
            $t->id();
            $t->string('plate')->nullable()->unique();
            $t->string('vin')->nullable()->unique();
            $t->string('model');
            foreach (['year', 'engine', 'gearbox', 'color', 'body', 'drive', 'mileage'] as $field) {
                $t->string($field)->nullable();
            }
            $t->text('memo')->nullable();
            $t->integer('version')->default(1);
        });
        Schema::table('visits', function ($t) {
            $t->foreignId('vehicle_id')->nullable()->constrained();
            $t->string('identifier')->nullable()->index();
            $t->text('work_order')->nullable();
            $t->integer('revision')->default(0);
        });
        Schema::table('accounts', fn ($t) => $t->timestamp('expires_at')->nullable());
        DB::table('accounts')->whereNotNull('email')->update(['expires_at' => now()->addDays(30)]);
    }
};
