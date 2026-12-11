/**
 * Main navigation.
 *
 * The header is hidden everywhere because every screen paints its own header
 * via <ScreenHeader />. A custom floating glass capsule replaces the default
 * tab bar so the chrome matches the Liquid Glass surfaces underneath.
 */

import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { useAuth } from '@/auth/AuthContext';
import { CircleUserRound, House, ReceiptText, Users } from '@/components/icons';
import { GlassTabBar } from '@/components/GlassTabBar';
import { useDueDateReminders } from '@/lib/useDueDateReminders';
import { colors } from '@/theme';

export default function TabsLayout(): React.JSX.Element {
  const { status } = useAuth();
  useDueDateReminders();

  if (status !== 'signedIn') {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <House size={size} color={color} strokeWidth={2.1} />,
        }}
      />
      <Tabs.Screen
        name="debts"
        options={{
          title: 'Debts',
          tabBarIcon: ({ color, size }) => <ReceiptText size={size} color={color} strokeWidth={2.1} />,
        }}
      />
      <Tabs.Screen
        name="people"
        options={{
          title: 'People',
          tabBarIcon: ({ color, size }) => <Users size={size} color={color} strokeWidth={2.1} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <CircleUserRound size={size} color={color} strokeWidth={2.1} />,
        }}
      />
    </Tabs>
  );
}
