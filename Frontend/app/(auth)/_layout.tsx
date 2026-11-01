/**
 * Auth group layout.
 *
 * The group needs its own layout to exist as a real screen in the root Stack;
 * without it Expo Router flattens the routes to "(auth)/login" and the root's
 * <Stack.Protected> guard cannot address the group.
 */

import React from 'react';
import { Stack } from 'expo-router';
import { colors } from '@/theme';

export default function AuthLayout(): React.JSX.Element {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
