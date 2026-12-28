<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('accounts', function ($t) {
            $t->id();
            $t->string('email')->nullable()->unique();
            $t->string('password')->nullable();
            $t->string('token')->unique();
        });
        Schema::table('visits', fn ($t) => $t->foreignId('account_id')->nullable()->constrained('accounts'));
    }
};
