<?php

declare(strict_types=1);

/**
 * Hiram API regression suite - no Composer, no PHPUnit.
 *
 * Runs against a live API and creates its own throwaway account, so it is safe
 * to point at the Docker demo stack: no demo data is read or changed.
 *
 *   php Backend/tests/api-tests.php
 *   TEST_API_URL=http://localhost:3000/api php Backend/tests/api-tests.php
 *
 * Exit code 0 means every assertion passed. Exit code 1 means a check failed
 * or the API could not be reached.
 */

$apiBase = rtrim(getenv('TEST_API_URL') ?: 'http://localhost:3000/api', '/');

$passed = 0;
$failed = 0;
$failures = [];

/**
 * @param array<string,mixed>|null $body
 * @return array{status:int, body:mixed, raw:string|false}
 */
function api(string $method, string $path, ?array $body = null, ?string $token = null): array
{
    global $apiBase;

    $headers = "Accept: application/json\r\nContent-Type: application/json\r\n";
    if ($token !== null && $token !== '') {
        $headers .= "Authorization: Bearer {$token}\r\n";
    }

    $options = [
        'http' => [
            'method' => $method,
            'header' => $headers,
            'ignore_errors' => true,
            'timeout' => 20,
        ],
    ];

    if ($body !== null) {
        $options['http']['content'] = json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }

    $raw = @file_get_contents($apiBase . $path, false, stream_context_create($options));
    $status = 0;

    foreach ($http_response_header ?? [] as $header) {
        if (preg_match('#^HTTP/\S+\s+(\d{3})#', $header, $match) === 1) {
            $status = (int) $match[1];
        }
    }

    return [
        'status' => $status,
        'body' => is_string($raw) ? json_decode($raw, true) : null,
        'raw' => $raw,
    ];
}

function format_value(mixed $value): string
{
    if (is_array($value)) {
        $json = json_encode($value, JSON_UNESCAPED_SLASHES);

        return $json === false ? 'array' : $json;
    }

    if (is_bool($value)) {
        return $value ? 'true' : 'false';
    }

    if ($value === null) {
        return 'null';
    }

    return is_string($value) ? "'{$value}'" : (string) $value;
}

function check(string $label, mixed $actual, mixed $expected): void
{
    global $passed, $failed, $failures;

    if ($actual === $expected) {
        $passed++;
        echo "  PASS  {$label}\n";

        return;
    }

    $failed++;
    $failures[] = $label;
    echo "  FAIL  {$label}\n";
    echo '        expected: ' . format_value($expected) . "\n";
    echo '        actual:   ' . format_value($actual) . "\n";
}

/**
 * @param array{status:int, body:mixed, raw:string|false} $response
 */
function check_status(string $label, array $response, int $expected): void
{
    check($label, $response['status'], $expected);

    if ($response['status'] === $expected) {
        return;
    }

    $raw = is_string($response['raw']) ? trim($response['raw']) : '(no body)';
    if (strlen($raw) > 500) {
        $raw = substr($raw, 0, 500) . '...';
    }
    echo '        response: ' . $raw . "\n";
}

/**
 * @param array{status:int, body:mixed, raw:string|false} $response
 */
function token_of(array $response): string
{
    $token = $response['body']['data']['token'] ?? '';

    return is_string($token) ? $token : '';
}

/**
 * @param array{status:int, body:mixed, raw:string|false} $response
 */
function data_of(array $response): mixed
{
    return $response['body']['data'] ?? null;
}

function section(string $title): void
{
    echo "\n{$title}\n";
}

echo "Hiram API regression suite\n";
echo "Base URL: {$apiBase}\n";

$probe = api('GET', '/health');
if ($probe['status'] === 0) {
    echo "\nERROR: could not reach {$apiBase}.\n";
    echo "Start the Docker stack (docker compose up -d) or the PHP server first.\n";
    exit(1);
}

if ($probe['status'] !== 200) {
    echo "\nERROR: /health returned {$probe['status']}.\n";
    echo (is_string($probe['raw']) ? $probe['raw'] : '(no body)') . "\n";
    exit(1);
}

section('HEALTH AND ROUTING');
check_status('GET /health', $probe, 200);
check('database connected', $probe['body']['data']['database']['connected'] ?? null, true);
check_status('unknown route returns 404', api('GET', '/does-not-exist'), 404);
check_status('wrong method returns 405', api('PATCH', '/auth/login'), 405);

$suffix = date('YmdHis') . bin2hex(random_bytes(3));
$email = "ci-{$suffix}@hiram.test";
$password = 'secret123';
$newPassword = 'secret456';

section('AUTH');
$register = api('POST', '/auth/register', [
    'name' => 'CI User',
    'email' => $email,
    'password' => $password,
    'currency' => 'PHP',
]);
check_status('register', $register, 201);
$registerToken = token_of($register);
check('register returns a token', strlen($registerToken) > 20, true);
check('register returns the account email', data_of($register)['user']['email'] ?? null, $email);

check_status('duplicate email rejected', api('POST', '/auth/register', [
    'name' => 'CI User',
    'email' => $email,
    'password' => $password,
]), 409);
check_status('invalid currency rejected', api('POST', '/auth/register', [
    'name' => 'CI User',
    'email' => "x-{$suffix}@hiram.test",
    'password' => $password,
    'currency' => 'USDT',
]), 422);
check_status('short name rejected', api('POST', '/auth/register', [
    'name' => 'A',
    'email' => "y-{$suffix}@hiram.test",
    'password' => $password,
]), 422);
check_status('wrong password returns 401', api('POST', '/auth/login', [
    'email' => $email,
    'password' => 'wrong-password',
]), 401);
check_status('me with token', api('GET', '/auth/me', null, $registerToken), 200);
check_status('me without token', api('GET', '/auth/me'), 401);
check_status('me with junk token', api('GET', '/auth/me', null, 'not-a-real-token'), 401);

$debtorName = "CI Person {$suffix}";

section('DEBTOR, DEBT, PAYMENT, MONEY MATH');
$debtor = api('POST', '/debtors', [
    'name' => $debtorName,
    'phone' => '0900 000 0000',
    'note' => 'suite',
], $registerToken);
check_status('create debtor', $debtor, 201);
$debtorId = (int) (data_of($debtor)['id'] ?? 0);
check('debtor id returned', $debtorId > 0, true);

$search = api('GET', '/debtors?q=' . rawurlencode($suffix), null, $registerToken);
check_status('search debtors', $search, 200);
$searchRows = data_of($search);
check('search finds exactly the new debtor', is_array($searchRows) ? count($searchRows) : -1, 1);
check('search row has the right id', $searchRows[0]['id'] ?? null, $debtorId);

$update = api('PUT', "/debtors/{$debtorId}", ['phone' => '0999 111 2222'], $registerToken);
check_status('update debtor', $update, 200);
check('phone updated', data_of($update)['phone'] ?? null, '0999 111 2222');
check('name preserved on partial update', data_of($update)['name'] ?? null, $debtorName);

$dueDate = date('Y-m-d', strtotime('-2 days'));
$debt = api('POST', '/debts', [
    'debtorId' => $debtorId,
    'amount' => '1000.00',
    'dueDate' => $dueDate,
    'note' => 'suite',
], $registerToken);
check_status('create debt', $debt, 201);
$debtId = (int) (data_of($debt)['id'] ?? 0);
check('debt id returned', $debtId > 0, true);
check('debt starts pending', data_of($debt)['status'] ?? null, 'pending');
check('debt starts with a full balance', data_of($debt)['balance'] ?? null, '1000.00');
check('past-due debt is flagged overdue', data_of($debt)['isOverdue'] ?? null, true);

check_status('zero amount rejected', api('POST', '/debts', [
    'debtorId' => $debtorId,
    'amount' => '0',
], $registerToken), 422);
check_status('nonexistent date rejected', api('POST', '/debts', [
    'debtorId' => $debtorId,
    'amount' => '10',
    'dueDate' => '2026-02-30',
], $registerToken), 422);
check_status('non-ISO date rejected', api('POST', '/debts', [
    'debtorId' => $debtorId,
    'amount' => '10',
    'dueDate' => '12/25/2026',
], $registerToken), 422);

$payment = api('POST', "/debts/{$debtId}/payments", [
    'amount' => '400.00',
    'method' => 'cash',
], $registerToken);
check_status('record payment', $payment, 201);
$paymentId = (int) (data_of($payment)['payment']['id'] ?? 0);
check('payment id returned', $paymentId > 0, true);
check('payment updates the balance', data_of($payment)['debt']['balance'] ?? null, '600.00');
check('payment updates the status', data_of($payment)['debt']['status'] ?? null, 'partial');
check_status('overpayment rejected', api('POST', "/debts/{$debtId}/payments", [
    'amount' => '5000.00',
], $registerToken), 422);

$stats = api('GET', '/stats/summary', null, $registerToken);
check_status('stats summary', $stats, 200);
$summary = data_of($stats);
check('overdue amount uses the remaining balance', $summary['overdueAmount'] ?? null, '600.00');
check('overdue count', $summary['overdueCount'] ?? null, 1);
check('total outstanding excludes paid money', $summary['totalOutstanding'] ?? null, '600.00');
check('total collected', $summary['totalCollected'] ?? null, '400.00');
check('debt count', $summary['debtCount'] ?? null, 1);
check('recent collections rows', is_array($summary['recentCollections'] ?? null) ? count($summary['recentCollections']) : -1, 1);
check('recent collections total', $summary['recentCollections'][0]['total'] ?? null, '400.00');

$debtorList = api('GET', '/debtors?q=' . rawurlencode($suffix), null, $registerToken);
check_status('debtor list after payment', $debtorList, 200);
$debtorRow = data_of($debtorList)[0] ?? [];
check('debtor debt count', $debtorRow['debtCount'] ?? null, 1);
check('debtor outstanding amount', $debtorRow['outstandingAmount'] ?? null, '600.00');
check('debtor overdue count', $debtorRow['overdueCount'] ?? null, 1);

$payments = api('GET', "/debts/{$debtId}/payments", null, $registerToken);
check_status('list payments', $payments, 200);
check('one live payment listed', is_array(data_of($payments)) ? count(data_of($payments)) : -1, 1);

check_status('undo payment', api('DELETE', "/payments/{$paymentId}", null, $registerToken), 200);
$statsAfterUndo = api('GET', '/stats/summary', null, $registerToken);
$summaryAfterUndo = data_of($statsAfterUndo);
check('overdue restored after undo', $summaryAfterUndo['overdueAmount'] ?? null, '1000.00');
check('collections cleared after undo', is_array($summaryAfterUndo['recentCollections'] ?? null) ? count($summaryAfterUndo['recentCollections']) : -1, 0);
check('collected total cleared after undo', $summaryAfterUndo['totalCollected'] ?? null, '0.00');

section('TRASH AND RESTORE');
check_status('delete debt', api('DELETE', "/debts/{$debtId}", null, $registerToken), 200);
check_status('deleted debt is hidden', api('GET', "/debts/{$debtId}", null, $registerToken), 404);
$statsAfterDelete = api('GET', '/stats/summary', null, $registerToken);
check('deleted debt leaves the ledger count', data_of($statsAfterDelete)['debtCount'] ?? null, 0);
$debtorListAfterDelete = api('GET', '/debtors?q=' . rawurlencode($suffix), null, $registerToken);
check('deleted debt leaves the person count', data_of($debtorListAfterDelete)[0]['debtCount'] ?? null, 0);

$trash = api('GET', '/trash', null, $registerToken);
check_status('trash listing', $trash, 200);
$trashDebts = data_of($trash)['debts'] ?? [];
check('trash lists the deleted debt', is_array($trashDebts) ? count($trashDebts) : -1, 1);
check('trash debt id matches', $trashDebts[0]['id'] ?? null, $debtId);
check('trash debt carries deletedAt', ($trashDebts[0]['deletedAt'] ?? null) !== null, true);

check_status('restore debt', api('POST', "/trash/debts/{$debtId}/restore", null, $registerToken), 200);
check_status('restored debt is visible', api('GET', "/debts/{$debtId}", null, $registerToken), 200);
$statsAfterRestore = api('GET', '/stats/summary', null, $registerToken);
check('restored debt returns to the overdue total', data_of($statsAfterRestore)['overdueAmount'] ?? null, '1000.00');

$personDelete = api('DELETE', "/debtors/{$debtorId}", null, $registerToken);
check_status('delete person', $personDelete, 200);
check('person delete reports removed debts', data_of($personDelete)['debtsRemoved'] ?? null, 1);
check_status('deleted person is hidden', api('GET', "/debtors/{$debtorId}", null, $registerToken), 404);
check_status('deleted person hides their debt', api('GET', "/debts/{$debtId}", null, $registerToken), 404);

$trashPerson = api('GET', '/trash', null, $registerToken);
$trashDebtors = data_of($trashPerson)['debtors'] ?? [];
check('trash lists the deleted person', is_array($trashDebtors) ? count($trashDebtors) : -1, 1);
check('trash person reports deleted debts', $trashDebtors[0]['deletedDebtCount'] ?? null, 1);

check_status('restore debt under a deleted person returns 409', api('POST', "/trash/debts/{$debtId}/restore", null, $registerToken), 409);
check_status('restore person', api('POST', "/trash/debtors/{$debtorId}/restore", null, $registerToken), 200);
check_status('person is back', api('GET', "/debtors/{$debtorId}", null, $registerToken), 200);
check_status('person restore cascades to debt', api('GET', "/debts/{$debtId}", null, $registerToken), 200);
check_status('restoring the same person twice returns 404', api('POST', "/trash/debtors/{$debtorId}/restore", null, $registerToken), 404);
check_status('restoring a missing debt returns 404', api('POST', '/trash/debts/999999999/restore', null, $registerToken), 404);
$statsAfterPersonRestore = api('GET', '/stats/summary', null, $registerToken);
check('person restore returns the debt count', data_of($statsAfterPersonRestore)['debtCount'] ?? null, 1);

section('PASSWORD CHANGE AND SESSIONS');
$loginA = api('POST', '/auth/login', ['email' => $email, 'password' => $password]);
$loginB = api('POST', '/auth/login', ['email' => $email, 'password' => $password]);
check_status('session A login', $loginA, 200);
check_status('session B login', $loginB, 200);
$tokenA = token_of($loginA);
$tokenB = token_of($loginB);

check_status('password change without the current password', api('PUT', '/auth/profile', [
    'password' => $newPassword,
], $tokenA), 422);
$wrongCurrent = api('PUT', '/auth/profile', [
    'password' => $newPassword,
    'currentPassword' => 'definitely-wrong',
], $tokenA);
check_status('password change with the wrong current password', $wrongCurrent, 422);
check('wrong current password flags the field', isset($wrongCurrent['body']['error']['errors']['currentPassword']), true);
check_status('password change', api('PUT', '/auth/profile', [
    'password' => $newPassword,
    'currentPassword' => $password,
], $tokenA), 200);
check_status('current session survives the password change', api('GET', '/auth/me', null, $tokenA), 200);
check_status('other session is revoked', api('GET', '/auth/me', null, $tokenB), 401);
check_status('registration session is revoked', api('GET', '/auth/me', null, $registerToken), 401);
check_status('old password no longer signs in', api('POST', '/auth/login', [
    'email' => $email,
    'password' => $password,
]), 401);
$newLogin = api('POST', '/auth/login', ['email' => $email, 'password' => $newPassword]);
check_status('new password signs in', $newLogin, 200);
$authToken = token_of($newLogin);

section('ACCOUNT RECOVERY AND DELETION');
$recoveryEmail = "recovery-{$suffix}@hiram.test";
$recoveryPassword = 'recover123';
$recoveryNewPassword = 'recover456';
$recoveryRegister = api('POST', '/auth/register', [
    'name' => 'Recovery User',
    'email' => $recoveryEmail,
    'password' => $recoveryPassword,
]);
check_status('recovery test account', $recoveryRegister, 201);
$recoveryToken = token_of($recoveryRegister);
check('new account has no recovery code', data_of($recoveryRegister)['user']['hasRecoveryCode'] ?? null, false);

check_status('recovery code requires a session', api('POST', '/auth/recovery-code', [
    'password' => $recoveryPassword,
]), 401);
check_status('recovery code requires the current password', api('POST', '/auth/recovery-code', [
    'password' => 'wrong-password',
], $recoveryToken), 422);

$recoveryIssue = api('POST', '/auth/recovery-code', [
    'password' => $recoveryPassword,
], $recoveryToken);
check_status('issue a recovery code', $recoveryIssue, 200);
$recoveryCode = data_of($recoveryIssue)['recoveryCode'] ?? '';
check(
    'recovery code has the expected shape',
    is_string($recoveryCode) && preg_match('/^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/', $recoveryCode) === 1,
    true
);
$meWithRecovery = api('GET', '/auth/me', null, $recoveryToken);
check('account reports a saved recovery code', data_of($meWithRecovery)['hasRecoveryCode'] ?? null, true);

check_status('recovery rejects the wrong code', api('POST', '/auth/recover', [
    'email' => $recoveryEmail,
    'recoveryCode' => 'AAAAA-AAAAA-AAAAA-AAAAA',
    'password' => $recoveryNewPassword,
]), 401);
check_status('recovery rejects an unknown email', api('POST', '/auth/recover', [
    'email' => "nobody-{$suffix}@hiram.test",
    'recoveryCode' => $recoveryCode,
    'password' => $recoveryNewPassword,
]), 401);
check_status('recovery with the saved code', api('POST', '/auth/recover', [
    'email' => $recoveryEmail,
    'recoveryCode' => $recoveryCode,
    'password' => $recoveryNewPassword,
]), 200);
check_status('recovery revokes the old session', api('GET', '/auth/me', null, $recoveryToken), 401);
check_status('old password stops working after recovery', api('POST', '/auth/login', [
    'email' => $recoveryEmail,
    'password' => $recoveryPassword,
]), 401);
$recoveryLogin = api('POST', '/auth/login', [
    'email' => $recoveryEmail,
    'password' => $recoveryNewPassword,
]);
check_status('new password signs in after recovery', $recoveryLogin, 200);
$recoveryToken2 = token_of($recoveryLogin);

check_status('recovery code is single-use', api('POST', '/auth/recover', [
    'email' => $recoveryEmail,
    'recoveryCode' => $recoveryCode,
    'password' => 'another789',
]), 401);
$meAfterRecovery = api('GET', '/auth/me', null, $recoveryToken2);
check('recovery code is consumed', data_of($meAfterRecovery)['hasRecoveryCode'] ?? null, false);

$recoveryDebtor = api('POST', '/debtors', [
    'name' => "Delete Me {$suffix}",
], $recoveryToken2);
check_status('recovery account can create ledger data', $recoveryDebtor, 201);

check_status('delete account requires the exact confirmation', api('POST', '/auth/account/delete', [
    'password' => $recoveryNewPassword,
    'confirmation' => 'delete',
], $recoveryToken2), 422);
check_status('delete account requires the password', api('POST', '/auth/account/delete', [
    'password' => 'wrong-password',
    'confirmation' => 'DELETE',
], $recoveryToken2), 422);
check_status('delete account', api('POST', '/auth/account/delete', [
    'password' => $recoveryNewPassword,
    'confirmation' => 'DELETE',
], $recoveryToken2), 200);
check_status('deleted account token is dead', api('GET', '/auth/me', null, $recoveryToken2), 401);
check_status('deleted account cannot sign in', api('POST', '/auth/login', [
    'email' => $recoveryEmail,
    'password' => $recoveryNewPassword,
]), 401);

section('TENANT ISOLATION');
$other = api('POST', '/auth/register', [
    'name' => 'Other User',
    'email' => "other-{$suffix}@hiram.test",
    'password' => 'secret123',
]);
check_status('second account register', $other, 201);
$otherToken = token_of($other);

$otherDebtors = api('GET', '/debtors', null, $otherToken);
check_status('other account lists debtors', $otherDebtors, 200);
check('other account sees an empty ledger', data_of($otherDebtors), []);
check_status('other account cannot read the person', api('GET', "/debtors/{$debtorId}", null, $otherToken), 404);
check_status('other account cannot pay the debt', api('POST', "/debts/{$debtId}/payments", [
    'amount' => '5.00',
], $otherToken), 404);
check_status('other account cannot delete the debt', api('DELETE', "/debts/{$debtId}", null, $otherToken), 404);
check_status('other account cannot restore the debt', api('POST', "/trash/debts/{$debtId}/restore", null, $otherToken), 404);
check_status('owner still sees the debt', api('GET', "/debts/{$debtId}", null, $authToken), 200);

section('RATE LIMITING');
$limitEmail = "limit-{$suffix}@hiram.test";
$lastAttempt = null;
for ($i = 0; $i < 5; $i++) {
    $lastAttempt = api('POST', '/auth/login', [
        'email' => $limitEmail,
        'password' => 'wrong-password',
    ]);
}
check_status('fifth bad login still returns 401', $lastAttempt, 401);
$blocked = api('POST', '/auth/login', [
    'email' => $limitEmail,
    'password' => 'wrong-password',
]);
check_status('sixth bad login returns 429', $blocked, 429);
check('throttle error code', $blocked['body']['error']['code'] ?? null, 'too_many_attempts');
check(
    'throttle message tells the user to wait',
    str_contains((string) ($blocked['body']['error']['message'] ?? ''), 'Too many attempts'),
    true
);

echo "\n" . str_repeat('-', 52) . "\n";
echo "{$passed} passed, {$failed} failed\n";

if ($failed > 0) {
    echo 'Failed checks: ' . implode(', ', $failures) . "\n";
    exit(1);
}

echo "All API regression checks passed.\n";
exit(0);
