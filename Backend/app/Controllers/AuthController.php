<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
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
    /**
     * A valid bcrypt hash used to keep the recover endpoint's timing similar
     * whether or not the email exists.
     */
    private const DUMMY_HASH = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';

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
     * POST /api/auth/recovery-code
     *
     * Issue (or replace) the one-time code used when the password is forgotten.
     * The current password is required so an unattended session cannot plant a
     * permanent backdoor.
     */
    public function generateRecoveryCode(Request $request): Response
    {
        $data = (new Validator($request->body))
            ->string('password', 1, 100)
            ->validate();

        /** @var array<string,mixed> $user */
        $user = $request->user;
        $userId = (int) $user['id'];

        RateLimiter::hit('recovery:generate:' . $userId, 10, 3600);

        if (!password_verify((string) $data['password'], (string) $user['password_hash'])) {
            throw ApiException::validation(
                ['password' => 'That password is incorrect.'],
                'That password is incorrect.'
            );
        }

        $code = $this->newRecoveryCode();
        User::setRecoveryHash(
            $userId,
            password_hash($this->normalizeRecoveryCode($code), PASSWORD_DEFAULT)
        );
        RateLimiter::clear('recovery:generate:' . $userId);

        return Response::ok(['recoveryCode' => $code]);
    }

    /**
     * POST /api/auth/recover
     *
     * Redeem a recovery code for a new password. Codes are single-use, and
     * every existing session is revoked on success.
     */
    public function recover(Request $request): Response
    {
        $data = (new Validator($request->body))
            ->email('email')
            ->string('recoveryCode', 1, 64)
            ->string('password', 8, 100)
            ->validate();

        $email = (string) $data['email'];
        RateLimiter::hit('recover:ip:' . RateLimiter::clientIp(), 20, 3600);
        RateLimiter::hit('recover:email:' . $email, 5, 3600);

        $user = User::findByEmail($email);
        $normalized = $this->normalizeRecoveryCode((string) $data['recoveryCode']);
        $hash = is_array($user) ? ($user['recovery_hash'] ?? null) : null;
        $hashToCheck = is_string($hash) && $hash !== '' ? $hash : self::DUMMY_HASH;

        // Always run the bcrypt check so unknown emails do not answer faster
        // than known ones. The length check gates acceptance, not timing.
        $matches = password_verify($normalized, $hashToCheck);
        $valid = $user !== null
            && is_string($hash)
            && $hash !== ''
            && strlen($normalized) === 20
            && $matches;

        if (!$valid) {
            throw new ApiException(
                'invalid_recovery',
                'That email and recovery code do not match.',
                401
            );
        }

        $pdo = Database::connection();
        $pdo->beginTransaction();

        try {
            User::updatePassword((int) $user['id'], (string) $data['password']);
            User::clearRecoveryHash((int) $user['id']);
            AuthToken::revokeAllForUser((int) $user['id']);
            $pdo->commit();
        } catch (\Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $error;
        }

        RateLimiter::clear('recover:email:' . $email);

        return Response::ok(['message' => 'Password updated. Sign in with your new password.']);
    }

    /**
     * POST /api/auth/account/delete
     *
     * Irreversibly delete the account and its whole ledger. Requiring both the
     * password and the literal word DELETE prevents accidental taps.
     */
    public function deleteAccount(Request $request): Response
    {
        $data = (new Validator($request->body))
            ->string('password', 1, 100)
            ->string('confirmation', 1, 20)
            ->validate();

        /** @var array<string,mixed> $user */
        $user = $request->user;
        $userId = (int) $user['id'];

        RateLimiter::hit('account:delete:' . $userId, 5, 3600);

        if ((string) $data['confirmation'] !== 'DELETE') {
            throw ApiException::validation(
                ['confirmation' => 'Type DELETE to confirm.'],
                'Type DELETE to confirm.'
            );
        }

        if (!password_verify((string) $data['password'], (string) $user['password_hash'])) {
            throw ApiException::validation(
                ['password' => 'That password is incorrect.'],
                'That password is incorrect.'
            );
        }

        if (!User::deleteAccount($userId)) {
            throw ApiException::notFound('Account not found.');
        }

        return Response::ok(['message' => 'Account deleted.']);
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

    /**
     * 20 characters from an unambiguous alphabet, grouped for transcription:
     * XXXXX-XXXXX-XXXXX-XXXXX.
     */
    private function newRecoveryCode(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $groups = [];

        for ($group = 0; $group < 4; $group++) {
            $value = '';
            for ($i = 0; $i < 5; $i++) {
                $value .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
            $groups[] = $value;
        }

        return implode('-', $groups);
    }

    private function normalizeRecoveryCode(string $code): string
    {
        return strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', $code));
    }
}
