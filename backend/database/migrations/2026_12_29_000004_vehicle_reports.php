<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('workshop_settings', fn ($t) => $t->text('provider_key')->nullable());
        Schema::create('vehicle_reports', function ($t) {
            $t->id();
            $t->string('identifier')->index();
            $t->string('vin')->nullable()->index();
            $t->string('plate')->nullable()->index();
            $t->string('provider_id')->unique();
            $t->text('result');
            $t->timestamp('created_at');
        });
    }
};
