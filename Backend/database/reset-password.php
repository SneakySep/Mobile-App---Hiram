<?php

declare(strict_types=1);

/**
 * Emergency password reset for a self-hosted install.
 *
 * Use this only when the account holder has lost both their password and their
 * one-time recovery code. It is an administrative action, so run it on the
 * server (or inside the backend container):
 *
 *   docker compose exec backend php database/reset-password.php user@example.com 'new-password'
 *
 * XAMPP:
 *   php database/reset-password.php user@example.com 'new-password'
 *
 * Every existing session for the account is revoked. The password is taken from
 * the command line, so clear your shell history if that matters on your host.
 */

use App\Core\Env;
use App\Models\AuthToken;
use App\Models\User;

$basePath = dirname(__DIR__);

require $basePath . '/app/autoload.php';

Env::load($basePath . '/.env');
if (!is_file($basePath . '/.env')) {
    Env::load($basePath . '/.env.example');
}

date_default_timezone_set('Asia/Manila');

$argv = $_SERVER['argv'] ?? [];
$email = strtolower(trim((string) ($argv[1] ?? '')));
$password = (string) ($argv[2] ?? '');

if ($email === '' || $password === '') {
    fwrite(STDERR, "Usage: php database/reset-password.php <email> <new-password>\n");
    exit(1);
}

if (mb_strlen($password) < 8 || mb_strlen($password) > 100) {
    fwrite(STDERR, "The new password must be between 8 and 100 characters.\n");
    exit(1);
}

try {
    $user = User::findByEmail($email);
    if ($user === null) {
        fwrite(STDERR, "No account found for {$email}.\n");
        exit(1);
    }

    User::updatePassword((int) $user['id'], $password);
    AuthToken::revokeAllForUser((int) $user['id']);
} catch (Throwable $error) {
    fwrite(STDERR, "[error] {$error->getMessage()}\n");
    exit(1);
}

echo "[ok] password updated for {$email}; all sessions revoked.\n";
echo "Sign in with the new password and create a fresh recovery code.\n";