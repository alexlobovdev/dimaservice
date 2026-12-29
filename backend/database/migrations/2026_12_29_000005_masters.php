<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('masters', function ($t) {
            $t->id();
            $t->string('name');
            $t->string('email')->unique();
            $t->string('password')->nullable();
            $t->string('invitation')->nullable()->unique();
            $t->timestamp('invite_until')->nullable();
            $t->string('session')->nullable()->unique();
            $t->timestamp('expires_at')->nullable();
        });
        Schema::create('report_requests', function ($t) {
            $t->string('identifier')->primary();
            $t->uuid('reference')->unique();
            $t->decimal('ceiling', 10, 2);
        });
    }
};
