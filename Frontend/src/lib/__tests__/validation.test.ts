import {
  amount,
  blankToNull,
  currency,
  dateOnly,
  email,
  maxLength,
  mergeErrors,
  normalizeAmount,
  password,
  phone,
  required,
} from '@/lib/validation';

describe('required', () => {
  it('rejects blank and too-short values', () => {
    expect(required('   ', 'Note')).toBe('Note is required.');
    expect(required('ab', 'Note', 3)).toBe('Note must be at least 3 characters.');
  });

  it('accepts a long enough trimmed value', () => {
    expect(required('  okay  ', 'Note', 3)).toBeNull();
  });
});

describe('email', () => {
  it('requires a value', () => {
    expect(email('')).toBe('Email is required.');
  });

  it('rejects obvious non-addresses', () => {
    expect(email('demo@hiram')).toBe('Enter a valid email address.');
    expect(email('demo hiram@app.com')).toBe('Enter a valid email address.');
  });

  it('accepts a normal address after trimming', () => {
    expect(email('  demo@hiram.app ')).toBeNull();
  });
});

describe('password', () => {
  it('honours the minimum length', () => {
    expect(password('')).toBe('Password is required.');
    expect(password('short', 8)).toBe('Password must be at least 8 characters.');
    expect(password('longenough', 8)).toBeNull();
  });
});

describe('amount', () => {
  it('requires a value by default', () => {
    expect(amount('')).toBe('Amount is required.');
    expect(amount('   ')).toBe('Amount is required.');
  });

  it('allows an empty optional amount', () => {
    expect(amount('', { required: false })).toBeNull();
  });

  it('rejects malformed input', () => {
    expect(amount('12.345')).toBe('Enter a valid amount with up to 2 decimals.');
    expect(amount('1,200')).toBe('Enter a valid amount with up to 2 decimals.');
    expect(amount('-5')).toBe('Enter a valid amount with up to 2 decimals.');
    expect(amount('0')).toBe('Amount must be greater than zero.');
    expect(amount('0.00')).toBe('Amount must be greater than zero.');
  });

  it('accepts whole numbers and two decimals', () => {
    expect(amount('2500')).toBeNull();
    expect(amount('2500.50')).toBeNull();
  });

  it('enforces an optional ceiling', () => {
    expect(amount('100.01', { max: 100 })).toBe('Amount cannot be more than 100.00.');
    expect(amount('100', { max: 100 })).toBeNull();
  });
});

describe('dateOnly', () => {
  it('treats blank as no date', () => {
    expect(dateOnly('')).toBeNull();
    expect(dateOnly('  ')).toBeNull();
  });

  it('requires the exact format', () => {
    expect(dateOnly('2026/11/01')).toBe('Use the format YYYY-MM-DD.');
    expect(dateOnly('2026-11-1')).toBe('Use the format YYYY-MM-DD.');
  });

  it('rejects impossible calendar dates', () => {
    expect(dateOnly('2026-02-31')).toBe('That date does not exist.');
    expect(dateOnly('2026-13-01')).toBe('That date does not exist.');
  });

  it('accepts real dates, including leap days', () => {
    expect(dateOnly('2026-11-01')).toBeNull();
    expect(dateOnly('2028-02-29')).toBeNull();
  });
});

describe('currency, phone, and length', () => {
  it('requires a three-letter code', () => {
    expect(currency('')).toBe('Currency is required.');
    expect(currency('PESO')).toBe('Use a 3-letter code, e.g. PHP.');
    expect(currency('php')).toBeNull();
  });

  it('allows a blank phone but caps the length', () => {
    expect(phone('')).toBeNull();
    expect(phone('0917 555 1234')).toBeNull();
    expect(phone('9'.repeat(31))).toBe('Phone number is too long.');
  });

  it('caps free text length after trimming', () => {
    expect(maxLength('  abc  ', 3, 'Note')).toBeNull();
    expect(maxLength('abcd', 3, 'Note')).toBe('Note must be 3 characters or fewer.');
  });
});

describe('form normalisation', () => {
  it('turns blank strings into nulls', () => {
    expect(blankToNull('   ')).toBeNull();
    expect(blankToNull(' hello ')).toBe('hello');
  });

  it('normalises amounts for the API', () => {
    expect(normalizeAmount(' 2500.5 ')).toBe('2500.50');
    expect(normalizeAmount('')).toBe('0.00');
    expect(normalizeAmount('nope')).toBe('0.00');
  });

  it('lets server field errors win over local ones', () => {
    expect(mergeErrors({ amount: 'local' }, { amount: 'server' })).toEqual({ amount: 'server' });
    expect(mergeErrors({ amount: 'local' })).toEqual({ amount: 'local' });
  });
});
