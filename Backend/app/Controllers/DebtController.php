<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Core\ApiException;
use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Models\Debt;
use App\Models\Payment;
use App\Services\DebtService;

final class DebtController
{
    public function __construct(private readonly DebtService $service = new DebtService())
    {
    }

    public function index(Request $request): Response
    {
        $debtorId = $request->query('debtorId');

        return Response::ok(Debt::allForUser(
            $request->userId(),
            $request->query('status'),
            $request->query('q'),
            ($debtorId === null || !ctype_digit($debtorId)) ? null : (int) $debtorId,
            $request->query('overdue') === '1' ? true : null,
            (string) $request->query('sort', 'recent')
        ));
    }

    public function show(Request $request): Response
    {
        $debt = $this->find($request);
        $debt['payments'] = Payment::forDebt((int) $debt['id'], $request->userId());

        return Response::ok($debt);
    }

    public function store(Request $request): Response
    {
        $userId = $request->userId();

        $data = (new Validator($request->body))
            ->integer('debtorId', false)
            ->string('debtorName', 2, 80, false)
            ->amount('amount')
            ->date('dueDate')
            ->string('note', 0, 500, false)
            ->validate();

        $pdo = Database::connection();
        $pdo->beginTransaction();

        try {
            // Creating the debtor and the debt is one unit of work. If the
            // debt insert fails we must not leave an orphaned person behind.
            $debtor = $this->service->resolveDebtor($userId, $data['debtorId'] ?? null, $data['debtorName'] ?? null);

            $id = Debt::create($userId, [
                'debtor_id' => $debtor['debtorId'],
                'amount' => $data['amount'],
                'due_date' => $data['dueDate'],
                'note' => $data['note'],
            ]);

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $e;
        }

        /** @var array<string,mixed> $debt */
        $debt = Debt::find($id, $userId);

        return Response::created($debt + ['debtorCreated' => $debtor['created']]);
    }

    public function update(Request $request): Response
    {
        $userId = $request->userId();
        $id = $request->paramInt('id');
        $body = $request->body;

        // Only keys actually present in the request are updated. The validator
        // fills absent optional fields with null, which must not clear a due
        // date or note the caller never mentioned.
        $hasAmount = array_key_exists('amount', $body);
        $hasDebtor = array_key_exists('debtorId', $body);

        $data = (new Validator($body))
            ->integer('debtorId', false)
            ->amount('amount', false, $hasAmount)
            ->date('dueDate')
            ->string('note', 0, 500, false)
            ->validate();

        $updates = [];

        $pdo = Database::connection();
        $pdo->beginTransaction();

        try {
            if (Debt::findForUpdate($id, $userId) === null) {
                throw ApiException::notFound('Debt not found.');
            }

            if ($hasDebtor && ($data['debtorId'] ?? null) !== null) {
                $this->service->resolveDebtor($userId, $data['debtorId'], null);
                $updates['debtor_id'] = (int) $data['debtorId'];
            }

            // Lowering the amount below what has already been paid would make
            // the balance negative, so the paid total caps it.
            if ($hasAmount) {
                $paid = Payment::sumForDebt($id, $userId);
                if ((float) $data['amount'] + 0.009 < $paid) {
                    throw ApiException::validation([
                        'amount' => sprintf(
                            'Amount cannot be less than the %s already recorded in payments.',
                            number_format($paid, 2)
                        ),
                    ]);
                }
                $updates['amount'] = $data['amount'];
            }

            if (array_key_exists('dueDate', $body)) {
                $updates['due_date'] = $data['dueDate'];
            }

            if (array_key_exists('note', $body)) {
                $updates['note'] = $data['note'];
            }

            if ($updates !== []) {
                Debt::update($id, $userId, $updates);
                Debt::refreshStatus($id, $userId);
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $e;
        }

        /** @var array<string,mixed> $debt */
        $debt = Debt::find($id, $userId);

        return Response::ok($debt);
    }

    public function destroy(Request $request): Response
    {
        $id = $request->paramInt('id');

        if (!Debt::softDelete($id, $request->userId())) {
            throw ApiException::notFound('Debt not found.');
        }

        return Response::ok(['id' => $id, 'deleted' => true]);
    }

    /**
     * Settle in one tap: records a payment for whatever is still owed.
     */
    public function settle(Request $request): Response
    {
        $userId = $request->userId();
        $debtId = $request->paramInt('id');

        $method = (string) ((new Validator($request->body))
            ->oneOf('method', Payment::METHODS, false, 'cash')
            ->validate()['method'] ?? 'cash');

        $pdo = Database::connection();
        $pdo->beginTransaction();

        try {
            $debt = $this->findLocked($request);

            if ($debt['status'] !== 'settled') {
                $balance = (float) $debt['balance'];

                if ($balance > 0) {
                    Payment::create($userId, [
                        'debt_id' => (int) $debt['id'],
                        'amount' => number_format($balance, 2, '.', ''),
                        'method' => $method,
                        'paid_at' => date('Y-m-d H:i:s'),
                        'note' => Payment::SETTLEMENT_NOTE,
                    ]);
                }

                Debt::update((int) $debt['id'], $userId, [
                    'status' => 'settled',
                    'settled_at' => date('Y-m-d H:i:s'),
                ]);
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $e;
        }

        /** @var array<string,mixed> $fresh */
        $fresh = Debt::find($debtId, $userId);
        $fresh['payments'] = Payment::forDebt($debtId, $userId);

        return Response::ok($fresh);
    }

    /**
     * Re-open a settled debt. A manual "settle in full" creates an automatic
     * adjustment row for the remaining balance; reopening reverses only that
     * adjustment and restores the collectible balance. Debts that were paid off
     * through real payments cannot be reopened without undoing a payment first.
     */
    public function reopen(Request $request): Response
    {
        $userId = $request->userId();
        $debtId = $request->paramInt('id');

        $pdo = Database::connection();
        $pdo->beginTransaction();

        try {
            $debt = $this->findLocked($request);

            if ($debt['status'] !== 'settled') {
                throw ApiException::conflict('Only a settled debt can be reopened.');
            }

            Payment::reverseSettlements($debtId, $userId);
            $paid = Payment::sumForDebt($debtId, $userId);

            if ($paid + 0.005 >= (float) $debt['amount']) {
                throw ApiException::conflict(
                    'This debt was paid in full. Undo a payment before reopening it.'
                );
            }

            Debt::update($debtId, $userId, [
                'status' => $paid > 0 ? 'partial' : 'pending',
                'settled_at' => null,
            ]);

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $e;
        }

        /** @var array<string,mixed> $fresh */
        $fresh = Debt::find($debtId, $userId);
        $fresh['payments'] = Payment::forDebt($debtId, $userId);

        return Response::ok($fresh);
    }

    /**
     * @return array<string,mixed>
     */
    private function find(Request $request): array
    {
        $debt = Debt::find($request->paramInt('id'), $request->userId());
        if ($debt === null) {
            throw ApiException::notFound('Debt not found.');
        }

        return $debt;
    }

    /**
     * Same as find(), but holds a row lock until the caller commits.
     *
     * @return array<string,mixed>
     */
    private function findLocked(Request $request): array
    {
        $id = $request->paramInt('id');
        $userId = $request->userId();

        if (Debt::findForUpdate($id, $userId) === null) {
            throw ApiException::notFound('Debt not found.');
        }

        $debt = Debt::find($id, $userId);
        if ($debt === null) {
            throw ApiException::notFound('Debt not found.');
        }

        return $debt;
    }
}

