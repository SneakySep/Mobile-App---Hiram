<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Core\Env;
use App\Core\Request;
use App\Core\Response;

final class HealthController
{
    public function index(Request $request): Response
    {
        $database = ['connected' => false];
        $error = null;

        try {
            Database::connection()->query('SELECT 1');
            $database['connected'] = true;
        } catch (\Throwable $e) {
            // Keep the raw driver message out of the public response: it can
            // include hostnames and credentials hints.
            $error = $e->getMessage();
        }

        $payload = [
            'app' => 'Hiram Debt Tracker API',
            'version' => '1.0.0',
            'database' => $database,
            'time' => date('c'),
        ];

        if (Env::bool('APP_DEBUG', false)) {
            $payload['php'] = PHP_VERSION;
            if ($error !== null) {
                $payload['database']['error'] = $error;
            }
        }

        return Response::ok($payload);
    }
}
