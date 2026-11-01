/**
 * Debt stack. This makes "debt" a real child of the root Stack so the
 * signed-in guard in app/_layout.tsx actually wraps these screens.
 */

import React from 'react';
import { Stack } from 'expo-router';
import { colors } from '@/theme';

export default function DebtLayout(): React.JSX.Element {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
