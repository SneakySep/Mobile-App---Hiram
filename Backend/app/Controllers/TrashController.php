<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Core\ApiException;
use App\Core\Request;
use App\Core\Response;
use App\Models\Debt;
use App\Models\Debtor;

/**
 * The recycle bin. Deleting is always a soft delete, so the user can undo a
 * mistake instead of retyping the whole ledger.
 */
final class TrashController
{
    public function index(Request $request): Response
    {
        $userId = $request->userId();

        return Response::ok([
            'debtors' => Debtor::trashedForUser($userId),
            'debts' => Debt::trashedForUser($userId),
        ]);
    }

    public function restoreDebtor(Request $request): Response
    {
        $userId = $request->userId();
        $id = $request->paramInt('id');

        $debtor = Debtor::findWithTrashed($id, $userId);
        if ($debtor === null || $debtor['deleted_at'] === null) {
            throw ApiException::notFound('Deleted person not found.');
        }

        $pdo = Database::connection();
        $pdo->beginTransaction();

        try {
            if (!Debtor::restore($id, $userId)) {
                throw ApiException::notFound('Deleted person not found.');
            }

            $debtsRestored = Debt::restoreForDebtor($id, $userId);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $e;
        }

        return Response::ok([
            'id' => $id,
            'restored' => true,
            'debtsRestored' => $debtsRestored,
        ]);
    }

    public function restoreDebt(Request $request): Response
    {
        $userId = $request->userId();
        $id = $request->paramInt('id');

        $debt = Debt::findWithTrashed($id, $userId);
        if ($debt === null || $debt['deleted_at'] === null) {
            throw ApiException::notFound('Deleted debt not found.');
        }

        $debtor = Debtor::findWithTrashed((int) $debt['debtor_id'], $userId);
        if ($debtor !== null && $debtor['deleted_at'] !== null) {
            throw ApiException::conflict(
                'Restore the person first to bring back their debts.',
                ['debt' => 'Restore the person first.']
            );
        }

        if (!Debt::restore($id, $userId)) {
            throw ApiException::notFound('Deleted debt not found.');
        }

        // A payment may have been undone while the debt sat in the bin.
        Debt::refreshStatus($id, $userId);

        return Response::ok(['id' => $id, 'restored' => true]);
    }
}
