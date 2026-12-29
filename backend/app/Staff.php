<?php

namespace App;

use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class Staff
{
    private static function administrator(Request $request): void
    {
        $key = env('ADMIN_KEY');
        abort_unless($key && hash_equals($key, (string) $request->bearerToken()), 401);
    }

    public static function authorize(Request $request): ?object
    {
        if ($request->header('X-Role') !== 'master') {
            self::administrator($request);

            return null;
        }
        $staff = DB::table('masters')->where('session', hash('sha256', (string) $request->bearerToken()))
            ->where('expires_at', '>', now())->first(['id', 'name', 'email']);
        abort_unless($staff, 401);

        return $staff;
    }

    public function access(Request $request, string $mode)
    {
        if ($mode === 'logout') {
            DB::table('masters')->where('session', hash('sha256', (string) $request->bearerToken()))->update(['session' => null, 'expires_at' => null]);

            return [];
        }
        $request->validate(['email' => 'required|email|max:160', 'password' => 'required|string|min:8|max:72']);
        $email = strtolower($request->input('email'));
        $session = Str::random(64);
        $changes = ['session' => hash('sha256', $session), 'expires_at' => now()->addHours(12)];
        $q = DB::table('masters')->where('email', $email);
        if ($mode === 'activate') {
            $request->validate(['invite' => 'required|string|size:64']);
            $q->where('invitation', hash('sha256', $request->input('invite')))->where('invite_until', '>', now());
            $changes += ['password' => password_hash($request->input('password'), PASSWORD_ARGON2ID), 'invitation' => null, 'invite_until' => null];
        } else {
            $digest = $q->value('password');
            abort_unless($digest && password_verify($request->input('password'), $digest), 401);
            $q->where('password', $digest);
        }
        abort_unless($q->update($changes), 401);

        return ['token' => $session];
    }

    public function team(Request $request, string $action)
    {
        self::administrator($request);
        $team = DB::table('masters');
        $result = [];
        if ($action === 'invite') {
            $values = $request->validate(['name' => 'required|string|max:100', 'email' => 'required|email|max:160']);
            $values['email'] = strtolower($values['email']);
            try {
                $id = $team->insertGetId($values);
            } catch (UniqueConstraintViolationException) {
                abort(409);
            }
        } elseif ($action !== 'list') {
            $id = $request->validate(['id' => 'required|integer|exists:masters,id'])['id'];
        }
        if ($action !== 'list') {
            $values = ['session' => null, 'expires_at' => null, 'password' => null, 'invitation' => null, 'invite_until' => null];
            if ($action !== 'disable') {
                $result['invite'] = Str::random(64);
                $values['invitation'] = hash('sha256', $result['invite']);
                $values['invite_until'] = now()->addHours(24);
            }
            DB::table('masters')->where('id', $id)->update($values);
        }
        $result['team'] = DB::table('masters')->orderBy('name')->get(['id', 'name', 'email', 'invite_until', 'password'])
            ->map(function ($person) {
                $person->state = $person->password ? 'Активен' : ($person->invite_until && strtotime($person->invite_until) > time() ? 'Приглашён' : 'Нет доступа');
                unset($person->password);

                return $person;
            });

        return $result;
    }
}
