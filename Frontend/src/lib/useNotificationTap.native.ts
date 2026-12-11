/**
 * Opens the matching debt when the user taps a due-date reminder. Also installs
 * the foreground handler so an in-app notification still shows a banner.
 */

import React from 'react';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function openDebtFrom(response: Notifications.NotificationResponse | null): void {
  const url = response?.notification.request.content.data?.url;
  if (typeof url !== 'string' || !/^\/debt\/\d+$/.test(url)) return;
  router.push(url);
}

export function useNotificationTap(): void {
  React.useEffect(() => {
    openDebtFrom(Notifications.getLastNotificationResponse());
    Notifications.clearLastNotificationResponse();

    const subscription = Notifications.addNotificationResponseReceivedListener(openDebtFrom);
    return () => subscription.remove();
  }, []);
}
