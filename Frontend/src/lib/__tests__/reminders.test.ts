import { cancelReminders, requestReminderPermission, syncReminders } from '@/lib/reminders';
import { makeDebt } from './fixtures';

type Permission = 'default' | 'denied' | 'granted';

class FakeNotification {
  static permission: Permission = 'default';
  /** What the user answers when the permission prompt is shown. */
  static promptResult: Permission = 'granted';
  static instances: FakeNotification[] = [];
  static requestPermission = jest.fn<Promise<Permission>, []>(async () => {
    FakeNotification.permission = FakeNotification.promptResult;
    return FakeNotification.promptResult;
  });

  readonly title: string;
  readonly options: { body?: string; tag?: string } | undefined;

  constructor(title: string, options?: { body?: string; tag?: string }) {
    this.title = title;
    this.options = options;
    FakeNotification.instances.push(this);
  }

  static reset(permission: Permission = 'granted', promptResult: Permission = 'granted'): void {
    FakeNotification.permission = permission;
    FakeNotification.promptResult = promptResult;
    FakeNotification.instances = [];
    FakeNotification.requestPermission = jest.fn<Promise<Permission>, []>(async () => {
      FakeNotification.permission = FakeNotification.promptResult;
      return FakeNotification.promptResult;
    });
  }
}

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    clear: () => map.clear(),
    key: (index) => [...map.keys()][index] ?? null,
    get length() {
      return map.size;
    },
  } as Storage;
}

const globals = globalThis as unknown as {
  Notification?: unknown;
  localStorage?: Storage;
};

const originalNotification = globals.Notification;
const originalStorage = globals.localStorage;

function installNotification(notification: unknown = FakeNotification): void {
  globals.Notification = notification;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 5, 15, 12, 0, 0)); // 2026-06-15 noon, local
  FakeNotification.reset('granted');
  globals.localStorage = memoryStorage();
  installNotification();
});

afterEach(() => {
  jest.useRealTimers();
});

afterAll(() => {
  globals.Notification = originalNotification;
  globals.localStorage = originalStorage;
});

describe('requestReminderPermission', () => {
  it('reports unsupported when the browser has no Notification API', async () => {
    installNotification(null);
    await expect(requestReminderPermission()).resolves.toBe(false);
  });

  it('returns true without prompting when already granted', async () => {
    FakeNotification.permission = 'granted';
    await expect(requestReminderPermission()).resolves.toBe(true);
    expect(FakeNotification.requestPermission).not.toHaveBeenCalled();
  });

  it('does not prompt when already denied', async () => {
    FakeNotification.permission = 'denied';
    await expect(requestReminderPermission()).resolves.toBe(false);
    expect(FakeNotification.requestPermission).not.toHaveBeenCalled();
  });

  it('prompts when undecided and follows the result', async () => {
    FakeNotification.permission = 'default';
    FakeNotification.promptResult = 'granted';
    await expect(requestReminderPermission()).resolves.toBe(true);
    expect(FakeNotification.requestPermission).toHaveBeenCalledTimes(1);

    FakeNotification.reset('default', 'denied');
    await expect(requestReminderPermission()).resolves.toBe(false);
  });

  it('treats a rejected prompt as denied', async () => {
    FakeNotification.permission = 'default';
    FakeNotification.requestPermission = jest.fn(async () => {
      throw new Error('blocked');
    });
    await expect(requestReminderPermission()).resolves.toBe(false);
  });
});

describe('syncReminders', () => {
  it('reports unsupported or denied without scheduling', async () => {
    installNotification(null);
    await expect(syncReminders([makeDebt()], 'PHP')).resolves.toEqual({
      scheduled: 0,
      permission: 'unsupported',
    });

    installNotification();
    FakeNotification.permission = 'denied';
    await expect(syncReminders([makeDebt()], 'PHP')).resolves.toEqual({
      scheduled: 0,
      permission: 'denied',
    });
    expect(FakeNotification.instances).toHaveLength(0);
  });

  it('stays quiet when nothing is due', async () => {
    FakeNotification.permission = 'granted';
    await expect(
      syncReminders(
        [
          makeDebt({ id: 1, dueDate: '2026-06-20' }), // future
          makeDebt({ id: 2, dueDate: null }), // no date
          makeDebt({ id: 3, dueDate: '2026-06-01', status: 'settled' }), // settled
        ],
        'PHP',
      ),
    ).resolves.toEqual({ scheduled: 0, permission: 'granted' });
    expect(FakeNotification.instances).toHaveLength(0);
  });

  it('groups overdue and due-today debts into one notification', async () => {
    const result = await syncReminders(
      [
        makeDebt({ id: 1, debtorName: 'Marco', dueDate: '2026-06-10', balance: '3000.00' }),
        makeDebt({ id: 2, debtorName: 'Jing', dueDate: '2026-06-14', balance: '500.00' }),
        makeDebt({ id: 3, debtorName: 'Arnel', dueDate: '2026-06-15', balance: '750.00' }),
      ],
      'PHP',
    );

    expect(result).toEqual({ scheduled: 3, permission: 'granted' });
    expect(FakeNotification.instances).toHaveLength(1);
    const [notification] = FakeNotification.instances;
    expect(notification.title).toBe('2 overdue payments');
    expect(notification.options?.body).toBe(
      ['Marco: PHP 3,000.00', 'Jing: PHP 500.00', 'Arnel: PHP 750.00'].join('\n'),
    );
    expect(notification.options?.tag).toBe('hiram-due-dates');
  });

  it('uses the singular title and trims the body to three rows', async () => {
    await syncReminders(
      [
        makeDebt({ id: 1, debtorName: 'A', dueDate: '2026-06-10', balance: '1.00' }),
        makeDebt({ id: 2, debtorName: 'B', dueDate: '2026-06-10', balance: '2.00' }),
        makeDebt({ id: 3, debtorName: 'C', dueDate: '2026-06-10', balance: '3.00' }),
        makeDebt({ id: 4, debtorName: 'D', dueDate: '2026-06-10', balance: '4.00' }),
      ],
      'PHP',
    );

    const [notification] = FakeNotification.instances;
    expect(notification.title).toBe('4 overdue payments');
    expect(notification.options?.body?.split('\n')).toHaveLength(4);
    expect(notification.options?.body).toContain('+1 more');
  });

  it('says "due today" when nothing is overdue yet', async () => {
    await syncReminders([makeDebt({ id: 1, debtorName: 'Marco', dueDate: '2026-06-15' })], 'PHP');
    expect(FakeNotification.instances[0].title).toBe('1 payment due today');
  });

  it('marks today so a later check does not repeat the notification', async () => {
    await syncReminders([makeDebt({ id: 1, dueDate: '2026-06-10' })], 'PHP');
    expect(globals.localStorage?.getItem('hiram.reminders.shown:2026-06-15')).toBe('1');

    await expect(syncReminders([makeDebt({ id: 1, dueDate: '2026-06-10' })], 'PHP')).resolves.toEqual({
      scheduled: 1,
      permission: 'granted',
    });
    expect(FakeNotification.instances).toHaveLength(1);
  });
});

describe('cancelReminders', () => {
  it('resolves on the web, where there is no schedule to clear', async () => {
    await expect(cancelReminders()).resolves.toBeUndefined();
  });
});
