<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Adds CORS headers only when CORS_ORIGIN is explicitly configured.
 *
 * The bundled web app is same-origin (`/api` behind nginx), so it does not
 * need CORS at all. Local Expo web development can opt in with `*` or a list of
 * exact origins; a production deployment should list its real web origin. An
 * unset value deliberately fails closed instead of defaulting to `*`.
 */
final class Cors
{
    public static function apply(): void
    {
        $allowed = trim((string) (Env::get('CORS_ORIGIN', '') ?? ''));

        if ($allowed === '*') {
            header('Access-Control-Allow-Origin: *');
        } elseif ($allowed !== '') {
            $origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
            $allowedList = array_map('trim', explode(',', $allowed));

            if ($origin !== '' && in_array($origin, $allowedList, true)) {
                header('Access-Control-Allow-Origin: ' . $origin);
            }
        }

        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Api-Token');
        header('Access-Control-Max-Age: 86400');

        if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }
}
