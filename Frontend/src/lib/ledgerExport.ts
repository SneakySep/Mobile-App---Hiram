/**
 * Ledger export builders.
 *
 * Pure string builders so the exact same snapshot can become either a CSV for
 * a spreadsheet or a printable statement. Money stays as the API's fixed-2
 * strings; the running balances below are presentation only.
 */

import type { Debt, Payment, SyncSnapshot, User } from '@/api/types';
import { formatDateOnly, formatDateTime, formatMoney, parseMoney, todayDateOnly } from './format';

const CSV_HEADER = [
  'Date',
  'Type',
  'Person',
  'Phone',
  'Debt #',
  'Note',
  'Amount',
  'Method',
  'Status',
  'Outstanding',
];

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  partial: 'Partial',
  settled: 'Settled',
};

interface LedgerEvent {
  date: string;
  type: 'Debt' | 'Payment';
  debt: Debt;
  note: string;
  amount: string;
  method: string;
  status: string;
  outstanding: string;
}

/** Quote a CSV cell, and neutralise spreadsheet formula injection. */
function csvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * One row per debt, immediately followed by its payments. Debts are ordered by
 * creation date, so each group reads as a running balance from "lent" to
 * "settled" instead of interleaving unrelated debts by payment date.
 */
export function ledgerCsv(snapshot: SyncSnapshot): string {
  const paymentsByDebt = new Map<number, Payment[]>();
  for (const payment of snapshot.payments) {
    const list = paymentsByDebt.get(payment.debtId) ?? [];
    list.push(payment);
    paymentsByDebt.set(payment.debtId, list);
  }

  const groups = snapshot.debts.map((debt) => {
    const amount = parseMoney(debt.amount);
    const events: LedgerEvent[] = [
      {
        date: debt.createdAt ?? '',
        type: 'Debt',
        debt,
        note: debt.note ?? '',
        amount: debt.amount,
        method: '',
        status: STATUS_LABELS[debt.status] ?? debt.status,
        outstanding: debt.amount,
      },
    ];

    let paid = 0;
    const payments = [...(paymentsByDebt.get(debt.id) ?? [])].sort(
      (a, b) => (a.paidAt ?? '').localeCompare(b.paidAt ?? '') || a.id - b.id,
    );

    for (const payment of payments) {
      paid += parseMoney(payment.amount);
      events.push({
        date: payment.paidAt ?? payment.createdAt ?? '',
        type: 'Payment',
        debt,
        note: payment.note ?? '',
        amount: payment.amount,
        method: payment.method,
        status: '',
        outstanding: Math.max(amount - paid, 0).toFixed(2),
      });
    }

    return { debt, events };
  });

  groups.sort(
    (a, b) =>
      a.events[0].date.localeCompare(b.events[0].date) || a.debt.id - b.debt.id,
  );

  const events = groups.flatMap((group) => group.events);

  const rows = events.map((event) => [
    event.date,
    event.type,
    event.debt.debtorName ?? '',
    event.debt.debtorPhone ?? '',
    String(event.debt.id),
    event.note,
    event.amount,
    event.method,
    event.status,
    event.outstanding,
  ]);

  const lines = [CSV_HEADER, ...rows].map((row) => row.map(csvCell).join(','));
  // The BOM keeps Excel from mangling names with accents.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function ledgerFileName(date = todayDateOnly()): string {
  return `hiram-ledger-${date}.csv`;
}

function escapeHtml(value: string | null | undefined): string {
  return (value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char,
  );
}

function statusClass(status: string): string {
  return STATUS_LABELS[status] ? status : 'pending';
}

interface PersonGroup {
  name: string;
  phone: string | null;
  debts: Debt[];
  outstanding: number;
}

function groupByPerson(snapshot: SyncSnapshot): PersonGroup[] {
  const people = new Map<number, PersonGroup>();

  for (const debt of snapshot.debts) {
    const existing = people.get(debt.debtorId) ?? {
      name: debt.debtorName ?? `Person #${debt.debtorId}`,
      phone: debt.debtorPhone,
      debts: [],
      outstanding: 0,
    };
    existing.debts.push(debt);
    existing.outstanding += parseMoney(debt.balance);
    people.set(debt.debtorId, existing);
  }

  for (const person of people.values()) {
    person.debts.sort((a, b) => (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31'));
  }

  return [...people.values()].sort(
    (a, b) => b.outstanding - a.outstanding || a.name.localeCompare(b.name),
  );
}

/**
 * A clean, ink-friendly statement: headline totals, then one table per person.
 * Rendered in the browser print dialog or the native print sheet, both of
 * which can save as PDF.
 */
export function statementHtml(snapshot: SyncSnapshot, user: User | null): string {
  const currency = user?.currency ?? 'PHP';
  const groups = groupByPerson(snapshot);
  const totalLent = snapshot.debts.reduce((sum, debt) => sum + parseMoney(debt.amount), 0);
  const totalPaid = snapshot.debts.reduce((sum, debt) => sum + parseMoney(debt.paidAmount), 0);
  const totalOutstanding = snapshot.debts.reduce((sum, debt) => sum + parseMoney(debt.balance), 0);
  const generated = formatDateTime(new Date().toISOString());
  const openDebts = snapshot.debts.filter((debt) => debt.status !== 'settled').length;

  const sections =
    groups.length === 0
      ? '<p class="empty">No debts recorded yet.</p>'
      : groups
          .map((group) => {
            const rows = group.debts
              .map((debt) => {
                const due = formatDateOnly(debt.dueDate) ?? 'No due date';
                return `
                  <tr>
                    <td>${escapeHtml(debt.note?.trim() || `Debt #${debt.id}`)}</td>
                    <td class="${debt.isOverdue ? 'overdue' : ''}">${escapeHtml(due)}</td>
                    <td><span class="status ${statusClass(debt.status)}">${escapeHtml(
                      STATUS_LABELS[debt.status] ?? debt.status,
                    )}</span></td>
                    <td class="num">${escapeHtml(formatMoney(debt.amount, currency))}</td>
                    <td class="num">${escapeHtml(formatMoney(debt.paidAmount, currency))}</td>
                    <td class="num strong">${escapeHtml(formatMoney(debt.balance, currency))}</td>
                  </tr>`;
              })
              .join('');

            return `
              <section class="person">
                <div class="person-head">
                  <div>
                    <h2>${escapeHtml(group.name)}</h2>
                    ${group.phone ? `<p class="phone">${escapeHtml(group.phone)}</p>` : ''}
                  </div>
                  <p class="person-total">${escapeHtml(
                    formatMoney(group.outstanding.toFixed(2), currency),
                  )} outstanding</p>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Debt</th>
                      <th>Due</th>
                      <th>Status</th>
                      <th class="num">Amount</th>
                      <th class="num">Paid</th>
                      <th class="num">Balance</th>
                    </tr>
                  </thead>
                  <tbody>${rows}</tbody>
                </table>
              </section>`;
          })
          .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hiram statement</title>
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    color: #10343b;
    background: #fff;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    font-size: 11px;
    line-height: 1.45;
  }
  .head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; }
  .brand { font-size: 26px; font-weight: 800; letter-spacing: -0.8px; color: #0b6371; }
  .brand-sub { margin-top: 2px; font-size: 10px; letter-spacing: 1.4px; text-transform: uppercase; color: #6c8388; }
  .doc { font-size: 18px; font-weight: 700; text-align: right; }
  .meta-line { margin-top: 3px; text-align: right; color: #6c8388; }
  .rule { height: 2px; margin: 16px 0 18px; background: #0b6371; border-radius: 2px; }
  .who { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; }
  .label { display: block; margin-bottom: 2px; font-size: 9px; letter-spacing: 1.2px; text-transform: uppercase; color: #6c8388; }
  .who strong { font-size: 15px; }
  .who .email { display: block; margin-top: 1px; color: #6c8388; }
  .summary { display: flex; gap: 10px; margin: 18px 0 22px; }
  .card { flex: 1; padding: 10px 12px; border: 1px solid #dbe7e9; border-radius: 8px; background: #f6fbfb; }
  .card span { display: block; font-size: 9px; letter-spacing: 0.8px; text-transform: uppercase; color: #6c8388; }
  .card strong { display: block; margin-top: 3px; font-size: 14px; color: #10343b; }
  .card.hot { background: #fff8f5; border-color: #f2d9d2; }
  .card.hot strong { color: #a63b2c; }
  h2 { margin: 0; font-size: 14px; }
  .person { margin: 0 0 18px; padding-top: 14px; border-top: 1px solid #e4edef; page-break-inside: avoid; }
  .person-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 7px; }
  .phone { margin: 1px 0 0; color: #6c8388; }
  .person-total { margin: 0; font-weight: 700; color: #0b6371; white-space: nowrap; }
  table { width: 100%; border-collapse: collapse; }
  th { padding: 4px 6px; border-bottom: 1px solid #c9dadd; font-size: 8.5px; letter-spacing: 0.7px; text-transform: uppercase; text-align: left; color: #6c8388; }
  td { padding: 5px 6px; border-bottom: 1px solid #edf3f4; vertical-align: top; }
  tr { page-break-inside: avoid; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .strong { font-weight: 700; }
  .overdue { color: #b42318; font-weight: 700; }
  .status { display: inline-block; padding: 1px 7px; border-radius: 99px; font-size: 8.5px; font-weight: 700; }
  .status.pending { background: #fdf3d8; color: #8a5b00; }
  .status.partial { background: #ddf2f5; color: #0b6371; }
  .status.settled { background: #dcf5e6; color: #17663a; }
  .empty { padding: 20px; border: 1px dashed #c9dadd; border-radius: 8px; text-align: center; color: #6c8388; }
  .foot { margin-top: 24px; padding-top: 10px; border-top: 1px solid #e4edef; font-size: 9px; color: #8a9da1; }
</style>
</head>
<body>
  <header class="head">
    <div>
      <div class="brand">Hiram</div>
      <div class="brand-sub">Private lending ledger</div>
    </div>
    <div>
      <div class="doc">Ledger statement</div>
      <div class="meta-line">Generated ${escapeHtml(generated)}</div>
    </div>
  </header>

  <div class="rule"></div>

  <section class="who">
    <div>
      <span class="label">Prepared for</span>
      <strong>${escapeHtml(user?.name ?? 'Your account')}</strong>
      ${user?.email ? `<span class="email">${escapeHtml(user.email)}</span>` : ''}
    </div>
    <div class="meta-line">${groups.length} ${groups.length === 1 ? 'person' : 'people'} · ${
      snapshot.debts.length
    } ${snapshot.debts.length === 1 ? 'debt' : 'debts'} · ${openDebts} open</div>
  </section>

  <section class="summary">
    <div class="card"><span>Total lent</span><strong>${escapeHtml(
      formatMoney(totalLent.toFixed(2), currency),
    )}</strong></div>
    <div class="card"><span>Collected</span><strong>${escapeHtml(
      formatMoney(totalPaid.toFixed(2), currency),
    )}</strong></div>
    <div class="card hot"><span>Outstanding</span><strong>${escapeHtml(
      formatMoney(totalOutstanding.toFixed(2), currency),
    )}</strong></div>
  </section>

  ${sections}

  <footer class="foot">
    Hiram · ${escapeHtml(user?.email ?? '')} · Figures are based on the ledger at the time of printing.
  </footer>
</body>
</html>`;
}
