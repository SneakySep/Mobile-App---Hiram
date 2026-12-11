/**
 * Notification taps do not exist on the web build; browser reminders are
 * informational only.
 */
export function useNotificationTap(): void {
  // No-op on web.
}
