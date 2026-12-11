<?php

declare(strict_types=1);

namespace App\Core;

/**
 * File-backed sliding-window limiter for unauthenticated endpoints.
 *
 * A database table would work too, but the backend intentionally has no
 * migration runner, and auth should not depend on a fresh install. Each bucket
 * is a tiny JSON file in the system temp directory, locked with flock so
 * concurrent Apache workers cannot race each other.
 */
final class RateLimiter
{
    /**
     * Record one attempt and throw a 429 once the bucket is full. Successful
     * callers should call clear() so normal sign-ins do not count against the
     * limit.
     */
    public static function hit(string $key, int $max, int $windowSeconds): void
    {
        $path = self::path($key);
        $handle = @fopen($path, 'c+');
        if ($handle === false) {
            // Never take authentication down because /tmp is unwritable.
            return;
        }

        try {
            if (!flock($handle, LOCK_EX)) {
                return;
            }

            $raw = stream_get_contents($handle);
            $timestamps = json_decode($raw === false ? '[]' : $raw, true);
            if (!is_array($timestamps)) {
                $timestamps = [];
            }

            $now = time();
            $cutoff = $now - $windowSeconds;
            $timestamps = array_values(array_filter(
                $timestamps,
                static fn ($value): bool => is_int($value) && $value > $cutoff
            ));

            if (count($timestamps) >= $max) {
                $oldest = (int) $timestamps[0];
                $retryMinutes = max(1, (int) ceil(($oldest + $windowSeconds - $now) / 60));
                $unit = $retryMinutes === 1 ? 'minute' : 'minutes';

                throw new ApiException(
                    'too_many_attempts',
                    "Too many attempts. Try again in {$retryMinutes} {$unit}.",
                    429
                );
            }

            $timestamps[] = $now;

            ftruncate($handle, 0);
            rewind($handle);
            fwrite($handle, json_encode($timestamps));
            fflush($handle);
        } finally {
            flock($handle, LOCK_UN);
            fclose($handle);
        }
    }

    public static function clear(string ...$keys): void
    {
        foreach ($keys as $key) {
            @unlink(self::path($key));
        }
    }

    /**
     * Best-effort client address. Forwarded headers are only trusted when the
     * direct peer is private/loopback (the bundled nginx proxy, or XAMPP), so
     * a public client cannot spoof its way around the IP bucket.
     */
    public static function clientIp(): string
    {
        $remote = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
        $validRemote = filter_var($remote, FILTER_VALIDATE_IP);
        $privatePeer = $remote === ''
            || filter_var($remote, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false;

        if ($privatePeer) {
            foreach (['HTTP_X_REAL_IP', 'HTTP_X_FORWARDED_FOR'] as $header) {
                $value = $_SERVER[$header] ?? null;
                if (!is_string($value) || trim($value) === '') {
                    continue;
                }

                $candidate = trim(explode(',', $value)[0]);
                if (filter_var($candidate, FILTER_VALIDATE_IP) !== false) {
                    return $candidate;
                }
            }
        }

        return $validRemote !== false ? $remote : 'unknown';
    }

    private static function path(string $key): string
    {
        return sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'hiram-throttle-' . hash('sha256', $key) . '.json';
    }
}
