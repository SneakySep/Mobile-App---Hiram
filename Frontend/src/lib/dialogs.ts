/**
 * Cross-platform confirmation and notification helpers.
 *
 * `Alert.alert` is a no-op in react-native-web, so destructive actions on the
 * web build (delete, sign out) would silently do nothing if we called it
 * directly. These helpers use the browser primitives on web and Alert on
 * native, keeping the same call sites on both platforms.
 */

import { Alert, Platform } from 'react-native';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Renders the confirm button as destructive on native. */
  destructive?: boolean;
}

type WebConfirm = (message?: string) => boolean;
type WebAlert = (message?: string) => void;

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  const {
    title,
    message,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    destructive = false,
  } = options;

  if (Platform.OS === 'web') {
    const text = message ? `${title}\n\n${message}` : title;
    const web = globalThis as { confirm?: WebConfirm };

    // Never perform a destructive action if the browser primitive is missing.
    return Promise.resolve(web.confirm ? web.confirm(text) : false);
  }

  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelLabel, style: 'cancel', onPress: () => resolve(false) },
        {
          text: confirmLabel,
          style: destructive ? 'destructive' : 'default',
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/** Show a simple message. Used for mutation failures. */
export function notify(title: string, message?: string): void {
  if (Platform.OS === 'web') {
    const web = globalThis as { alert?: WebAlert };
    web.alert?.(message ? `${title}\n\n${message}` : title);
    return;
  }

  Alert.alert(title, message);
}
