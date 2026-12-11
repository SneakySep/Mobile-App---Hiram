import {
  addDaysDateOnly,
  addMonthsDateOnly,
  dateOnlyFromDate,
  dateOnlyToIso,
  daysUntil,
  formatCompactMoney,
  formatDateOnly,
  formatDateTime,
  formatMoney,
  parseMoney,
  parseServerDate,
  relativeDueLabel,
  shortDayLabel,
  toMoneyString,
  todayDateOnly,
} from '@/lib/format';

describe('parseMoney', () => {
  it('treats missing and unparseable values as zero', () => {
    expect(parseMoney(null)).toBe(0);
    expect(parseMoney(undefined)).toBe(0);
    expect(parseMoney('')).toBe(0);
    expect(parseMoney('not money')).toBe(0);
  });

  it('parses fixed-2 strings and numbers', () => {
    expect(parseMoney('2500.50')).toBe(2500.5);
    expect(parseMoney(12)).toBe(12);
  });
});

describe('money formatting', () => {
  it('normalises to the validator shape', () => {
    expect(toMoneyString('2500.5')).toBe('2500.50');
    expect(toMoneyString('abc')).toBe('0.00');
  });

  it('groups thousands and keeps two decimals', () => {
    expect(formatMoney('18850')).toBe('PHP 18,850.00');
    expect(formatMoney('1234567.899')).toBe('PHP 1,234,567.90');
  });

  it('respects the currency and keeps the sign outside the symbol', () => {
    expect(formatMoney('-500', 'USD')).toBe('-USD 500.00');
  });

  it('compacts large amounts for tiles', () => {
    expect(formatCompactMoney('9999')).toBe('PHP 9,999.00');
    expect(formatCompactMoney('12500')).toBe('PHP 12.5k');
    expect(formatCompactMoney('2000000')).toBe('PHP 2.0M');
  });
});

describe('server date parsing', () => {
  it('accepts the space-separated server form', () => {
    const parsed = parseServerDate('2026-10-22 13:11:02');
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(9);
    expect(parsed?.getDate()).toBe(22);
  });

  it('accepts ISO strings and rejects junk', () => {
    expect(parseServerDate('2026-10-22T13:11:02')?.getHours()).toBe(13);
    expect(parseServerDate('')).toBeNull();
    expect(parseServerDate('nope')).toBeNull();
  });

  it('formats a date-only value without timezone drift', () => {
    expect(formatDateOnly('2026-11-01')).toBe('Nov 1, 2026');
    expect(formatDateOnly(null)).toBeNull();
  });

  it('formats a datetime in local time', () => {
    expect(formatDateTime('2026-10-22 09:05:00')).toBe('Oct 22, 2026 9:05 AM');
    expect(formatDateTime('2026-10-22 00:30:00')).toBe('Oct 22, 2026 12:30 AM');
    expect(formatDateTime(null)).toBe('-');
  });
});

describe('date-only arithmetic', () => {
  it('builds today and ISO helpers', () => {
    expect(todayDateOnly()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(dateOnlyFromDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(dateOnlyToIso('2026-11-01')).toBe('2026-11-01T12:00:00');
  });

  it('adds days across a month boundary', () => {
    expect(addDaysDateOnly('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDaysDateOnly('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('adds months and clamps short months', () => {
    expect(addMonthsDateOnly('2026-01-15', 1)).toBe('2026-02-15');
    expect(addMonthsDateOnly('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsDateOnly('2026-11-30', 25)).toBe('2028-12-30');
  });

  it('returns the input when the date cannot be parsed', () => {
    expect(addDaysDateOnly('nope', 1)).toBe('nope');
    expect(addMonthsDateOnly('nope', 1)).toBe('nope');
  });
});

describe('due-date labels', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('counts whole days from today', () => {
    expect(daysUntil('2026-06-15')).toBe(0);
    expect(daysUntil('2026-06-18')).toBe(3);
    expect(daysUntil('2026-06-12')).toBe(-3);
    expect(daysUntil(null)).toBeNull();
    expect(daysUntil('nope')).toBeNull();
  });

  it('words the relative label', () => {
    expect(relativeDueLabel(null)).toBe('No due date');
    expect(relativeDueLabel('2026-06-15')).toBe('Due today');
    expect(relativeDueLabel('2026-06-16')).toBe('Due tomorrow');
    expect(relativeDueLabel('2026-06-20')).toBe('Due in 5 days');
    expect(relativeDueLabel('2026-06-14')).toBe('1 day overdue');
    expect(relativeDueLabel('2026-06-10')).toBe('5 days overdue');
  });

  it('shortens chart axis labels', () => {
    expect(shortDayLabel('2026-09-30')).toBe('9/30');
    expect(shortDayLabel('')).toBe('');
    expect(shortDayLabel('weird')).toBe('weird');
  });
});
