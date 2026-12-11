/**
 * Small on-device preference store for reminder settings.
 *
 * Preference data is not secret, but SecureStore is already available on
 * native and localStorage is the browser equivalent, so this avoids adding a
 * storage dependency just for one flag.
 */

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REMINDERS_KEY = 'hiram.reminders.dueDates';

function webStorage(): Storage | null {
  if (typeof globalThis === 'undefined') return null;
  return (globalThis as { localStorage?: Storage }).localStorage ?? null;
}

export async function getReminderPreference(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      return webStorage()?.getItem(REMINDERS_KEY) === '1';
    }
    return (await SecureStore.getItemAsync(REMINDERS_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function setReminderPreference(enabled: boolean): Promise<void> {
  const value = enabled ? '1' : '0';
  if (Platform.OS === 'web') {
    webStorage()?.setItem(REMINDERS_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(REMINDERS_KEY, value);
}
