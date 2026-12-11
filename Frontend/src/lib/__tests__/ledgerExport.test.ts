import { ledgerCsv, ledgerFileName, statementHtml } from '@/lib/ledgerExport';
import { makeDebt, makeDebtor, makePayment, makeSnapshot, makeUser } from './fixtures';

function rows(csv: string): string[] {
  return csv.replace(/^\uFEFF/, '').trim().split('\r\n');
}

describe('ledgerCsv', () => {
  it('starts with a BOM, a header, and CRLF line endings', () => {
    const csv = ledgerCsv(makeSnapshot());
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('\r\n');
    expect(rows(csv)[0]).toBe(
      'Date,Type,Person,Phone,Debt #,Note,Amount,Method,Status,Outstanding',
    );
  });

  it('lists a debt row before its own payments, with a running balance', () => {
    const csv = ledgerCsv(
      makeSnapshot({
        debts: [
          makeDebt({ id: 7, amount: '4500.00', paidAmount: '1500.00', balance: '3000.00' }),
          makeDebt({ id: 8, amount: '1200.00', paidAmount: '0.00', balance: '1200.00', status: 'pending' }),
        ],
        payments: [makePayment({ id: 3, debtId: 7, amount: '1500.00', method: 'gcash' })],
      }),
    );

    const lines = rows(csv);
    expect(lines).toHaveLength(1 + 2 + 1);

    const debtRow = lines.find((line) => line.includes(',Debt,') && line.includes(',7,'));
    const paymentRow = lines.find((line) => line.includes(',Payment,') && line.includes(',7,'));
    expect(debtRow).toBeDefined();
    expect(paymentRow).toBeDefined();
    expect(lines.indexOf(debtRow!)).toBeLessThan(lines.indexOf(paymentRow!));

    // Debt creation shows the full amount; the payment row subtracts it.
    expect(debtRow).toContain(',4500.00,,Partial,4500.00');
    expect(paymentRow).toContain(',1500.00,gcash,,3000.00');
  });

  it('orders debt groups by creation date and then by id', () => {
    const csv = ledgerCsv(
      makeSnapshot({
        debts: [
          makeDebt({ id: 9, createdAt: '2026-11-01 08:00:00', debtorName: 'Later' }),
          makeDebt({ id: 4, createdAt: '2026-10-01 08:00:00', debtorName: 'Earlier' }),
          makeDebt({ id: 5, createdAt: '2026-10-01 08:00:00', debtorName: 'Second' }),
        ],
        payments: [],
      }),
    );

    const debtLines = rows(csv).filter((line) => line.includes(',Debt,'));
    expect(debtLines[0]).toContain('Earlier');
    expect(debtLines[1]).toContain('Second');
    expect(debtLines[2]).toContain('Later');
  });

  it('never reports a negative outstanding balance', () => {
    const csv = ledgerCsv(
      makeSnapshot({
        debts: [makeDebt({ id: 1, amount: '100.00', paidAmount: '100.00', balance: '0.00', status: 'settled' })],
        payments: [makePayment({ id: 1, debtId: 1, amount: '100.00', method: 'cash' })],
      }),
    );

    const outstanding = rows(csv)
      .slice(1)
      .map((line) => Number(line.slice(line.lastIndexOf(',') + 1)));
    expect(outstanding).toEqual([100, 0]);
    expect(outstanding.every((value) => value >= 0)).toBe(true);
  });

  it('neutralises spreadsheet formulas and escapes quotes', () => {
    const csv = ledgerCsv(
      makeSnapshot({
        debts: [
          makeDebt({
            id: 1,
            debtorName: 'Ana "Boss"',
            debtorPhone: '+63 917 555 0000',
            note: '=SUM(A1,B1)',
          }),
        ],
        payments: [],
      }),
    );

    expect(csv).toContain('"\'=SUM(A1,B1)"');
    expect(csv).toContain("'+63 917 555 0000");
    expect(csv).toContain('"Ana ""Boss"""');
  });

  it('names the file by day', () => {
    expect(ledgerFileName('2026-12-11')).toBe('hiram-ledger-2026-12-11.csv');
  });
});

describe('statementHtml', () => {
  it('renders a document with totals, people, and status pills', () => {
    const snapshot = makeSnapshot({
      debtors: [
        makeDebtor({ id: 1, name: 'Marco Reyes' }),
        makeDebtor({ id: 2, name: 'Jing Dela Cruz', phone: null }),
      ],
      debts: [
        makeDebt({ id: 1, debtorId: 1, debtorName: 'Marco Reyes', balance: '3000.00', amount: '4500.00', paidAmount: '1500.00' }),
        makeDebt({
          id: 2,
          debtorId: 2,
          debtorName: 'Jing Dela Cruz',
          amount: '8000.00',
          paidAmount: '8000.00',
          balance: '0.00',
          status: 'settled',
        }),
      ],
      payments: [],
    });

    const html = statementHtml(snapshot, makeUser());
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('Ledger statement');
    expect(html).toContain('demo@hiram.app');
    expect((html.match(/<section class="person">/g) ?? []).length).toBe(2);
    expect(html).toContain('PHP 12,500.00'); // total lent
    expect(html).toContain('PHP 3,000.00'); // outstanding
    expect(html).toContain('status settled');
    expect(html).toContain('status partial');
  });

  it('orders people by outstanding balance', () => {
    const html = statementHtml(
      makeSnapshot({
        debtors: [makeDebtor({ id: 1, name: 'Small' }), makeDebtor({ id: 2, name: 'Big' })],
        debts: [
          makeDebt({ id: 1, debtorId: 1, debtorName: 'Small', balance: '100.00' }),
          makeDebt({ id: 2, debtorId: 2, debtorName: 'Big', balance: '9000.00' }),
        ],
        payments: [],
      }),
      makeUser(),
    );

    expect(html.indexOf('<h2>Big</h2>')).toBeLessThan(html.indexOf('<h2>Small</h2>'));
  });

  it('escapes names and notes, and marks overdue rows', () => {
    const html = statementHtml(
      makeSnapshot({
        debtors: [makeDebtor({ id: 1, name: '<Marco & Co>' })],
        debts: [
          makeDebt({
            id: 1,
            debtorName: '<Marco & Co>',
            note: 'Late & loud',
            isOverdue: true,
          }),
        ],
        payments: [],
      }),
      makeUser(),
    );

    expect(html).toContain('&lt;Marco &amp; Co&gt;');
    expect(html).toContain('Late &amp; loud');
    expect(html).toContain('class="overdue"');
  });

  it('falls back to a friendly empty state and default currency', () => {
    const html = statementHtml(makeSnapshot({ debtors: [], debts: [], payments: [] }), null);
    expect(html).toContain('No debts recorded yet.');
    expect(html).toContain('Your account');
    expect(html).toContain('PHP 0.00');
  });
});
