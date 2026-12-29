<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vehicle_reports', function ($t) {
            $t->text('encrypted_response')->nullable();
            $t->timestamp('next_check')->nullable()->index();
            $t->uuid('reference')->nullable()->unique();
        });
        Schema::table('report_requests', function ($t) {
            $t->text('blocks')->nullable();
            $t->string('lookup')->nullable();
        });
    }
};
