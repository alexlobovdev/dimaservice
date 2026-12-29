<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('documents', function ($t) {
            $t->id();
            $t->foreignId('visit_id')->constrained();
            $t->integer('revision');
            $t->string('kind');
            $t->text('snapshot');
            $t->timestamp('created_at');
            $t->timestamp('resolved_at')->nullable();
            $t->unique(['visit_id', 'revision']);
        });
        Schema::create('workshop_settings', function ($t) {
            $t->integer('id')->primary();
            $t->text('defaults');
        });
    }
};
