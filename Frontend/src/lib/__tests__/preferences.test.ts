import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { getReminderPreference, setReminderPreference } from '@/lib/preferences';

const KEY = 'hiram.reminders.dueDates';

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

const originalOS = Platform.OS;
const globals = globalThis as unknown as { localStorage?: Storage };
const originalStorage = globals.localStorage;

beforeEach(() => {
  (Platform as unknown as { OS: string }).OS = 'ios';
  globals.localStorage = memoryStorage();
});

afterAll(() => {
  (Platform as unknown as { OS: string }).OS = originalOS;
  globals.localStorage = originalStorage;
});

describe('native preference', () => {
  it('reads and writes the secure-store flag', async () => {
    const get = jest.spyOn(SecureStore, 'getItemAsync').mockResolvedValue('1');
    const set = jest.spyOn(SecureStore, 'setItemAsync').mockResolvedValue();

    await expect(getReminderPreference()).resolves.toBe(true);
    expect(get).toHaveBeenCalledWith(KEY);

    await setReminderPreference(false);
    expect(set).toHaveBeenCalledWith(KEY, '0');

    await setReminderPreference(true);
    expect(set).toHaveBeenCalledWith(KEY, '1');
  });

  it('treats a secure-store failure as disabled', async () => {
    jest.spyOn(SecureStore, 'getItemAsync').mockRejectedValue(new Error('keychain unavailable'));
    await expect(getReminderPreference()).resolves.toBe(false);
  });
});

describe('web preference', () => {
  beforeEach(() => {
    (Platform as unknown as { OS: string }).OS = 'web';
  });

  it('stores the flag in localStorage', async () => {
    await expect(getReminderPreference()).resolves.toBe(false);

    await setReminderPreference(true);
    expect(globals.localStorage?.getItem(KEY)).toBe('1');
    await expect(getReminderPreference()).resolves.toBe(true);

    await setReminderPreference(false);
    expect(globals.localStorage?.getItem(KEY)).toBe('0');
  });
});