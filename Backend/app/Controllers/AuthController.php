<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\ApiException;
use App\Core\Env;
use App\Core\RateLimiter;
use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Models\AuthToken;
use App\Models\User;

final class AuthController
{
    public function register(Request $request): Response
    {
        $data = (new Validator($request->body))
            ->string('name', 2, 80)
            ->email('email')
            ->string('password', 8, 100)
            ->currency('currency', false, 'PHP')
            ->validate();

        if (User::findByEmail((string) $data['email']) !== null) {
            throw ApiException::conflict('That email is already registered.', ['email' => 'Already in use.']);
        }

        // Only real account creations count against the bucket, so repeated
        // validation errors cannot lock a developer out of the smoke test.
        RateLimiter::hit('register:ip:' . RateLimiter::clientIp(), 10, 3600);

        $userId = User::create(
            (string) $data['name'],
            (string) $data['email'],
            (string) $data['password'],
            (string) ($data['currency'] ?? 'PHP')
        );

        return Response::created($this->tokenPayload($userId));
    }

    public function login(Request $request): Response
    {
        $ip = RateLimiter::clientIp();
        $emailInput = $request->input('email');
        $emailKey = is_string($emailInput) ? strtolower(trim($emailInput)) : '';

        // Two buckets: a wide one per network and a tight one per account, so
        // one noisy IP cannot lock out everybody and one account cannot be
        // hammered from a botnet.
        RateLimiter::hit('login:ip:' . $ip, 20, 900);
        if ($emailKey !== '') {
            RateLimiter::hit('login:email:' . $emailKey, 5, 900);
        }

        $data = (new Validator($request->body))
            ->email('email')
            ->string('password', 1, 100)
            ->validate();

        $user = User::findByEmail((string) $data['email']);

        if ($user === null || !password_verify((string) $data['password'], (string) $user['password_hash'])) {
            throw new ApiException('invalid_credentials', 'Incorrect email or password.', 401);
        }

        // A good sign-in wipes the failure history for both buckets.
        RateLimiter::clear('login:ip:' . $ip);
        if ($emailKey !== '') {
            RateLimiter::clear('login:email:' . $emailKey);
        }

        // Keep at most a handful of live sessions per account.
        if (AuthToken::countForUser((int) $user['id']) >= 8) {
            AuthToken::revokeOldestForUser((int) $user['id'], 5);
        }

        return Response::ok($this->tokenPayload((int) $user['id']));
    }

    public function me(Request $request): Response
    {
        /** @var array<string,mixed> $user */
        $user = $request->user;

        return Response::ok(User::present($user));
    }

    public function logout(Request $request): Response
    {
        $token = $request->bearerToken();
        if ($token !== null) {
            AuthToken::revoke($token);
        }

        return Response::ok(['message' => 'Signed out.']);
    }

    public function updateProfile(Request $request): Response
    {
        $body = $request->body;
        $wantsPassword = array_key_exists('password', $body)
            && $body['password'] !== null
            && $body['password'] !== '';

        $data = (new Validator($body))
            ->string('name', 2, 80, false)
            ->currency('currency', false)
            ->string('password', 8, 100, false)
            ->string('currentPassword', 1, 100, false)
            ->validate();

        /** @var array<string,mixed> $user */
        $user = $request->user;

        if ($wantsPassword) {
            $current = $data['currentPassword'] ?? null;

            if ($current === null) {
                throw ApiException::validation(
                    ['currentPassword' => 'Enter your current password.'],
                    'Your current password is required to set a new one.'
                );
            }

            if (!password_verify((string) $current, (string) ($user['password_hash'] ?? ''))) {
                throw ApiException::validation(
                    ['currentPassword' => 'That password is incorrect.'],
                    'That password is incorrect.'
                );
            }
        }

        unset($data['currentPassword']);
        $data = array_filter($data, static fn ($value): bool => $value !== null);

        User::updateProfile((int) $user['id'], $data);

        if ($wantsPassword) {
            // Keep this device signed in, but drop every other session that was
            // opened with the old password.
            AuthToken::revokeAllExcept((int) $user['id'], $request->bearerToken());
        }

        return Response::ok(User::present(User::findById((int) $user['id']) ?? $user));
    }

    /**
     * @return array<string,mixed>
     */
    private function tokenPayload(int $userId): array
    {
        $issued = AuthToken::issue($userId, Env::int('TOKEN_TTL_DAYS', 30));
        $user = User::findById($userId);

        if ($user === null) {
            throw ApiException::unauthenticated();
        }

        return [
            'token' => $issued['token'],
            'expiresAt' => $issued['expiresAt'],
            'user' => User::present($user),
        ];
    }
}
