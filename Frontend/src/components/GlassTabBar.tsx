/**
 * Floating Liquid Glass tab capsule.
 *
 * The default tab bar is replaced so the active destination can sit inside a
 * gradient pill and the whole bar can float above the aurora with a specular
 * rim. Keyboard visibility hides it, matching the old behaviour.
 */

import React from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { tapHaptic } from '@/lib/haptics';
import { colors, fonts, gradients, radii, shadows, spacing } from '@/theme';
import { Text } from './Text';

const CAN_BLUR = Platform.OS !== 'android';

export function GlassTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps): React.JSX.Element | null {
  const [keyboardVisible, setKeyboardVisible] = React.useState(false);

  React.useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboardVisible) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { paddingBottom: Math.max(insets.bottom, spacing.sm + 2) },
      ]}
    >
      <View style={styles.capsuleShadow}>
        <View style={styles.capsule}>
          {CAN_BLUR ? (
            <BlurView
              intensity={66}
              tint="light"
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View pointerEvents="none" style={styles.tint} />
          <LinearGradient
            pointerEvents="none"
            colors={gradients.sheen}
            locations={[0, 0.4, 0.8]}
            start={{ x: 0.05, y: 0 }}
            end={{ x: 0.95, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={styles.rim} />

          <View style={styles.row}>
            {state.routes.map((route, index) => {
              const { options } = descriptors[route.key]!;
              const focused = state.index === index;
              const label =
                typeof options.tabBarLabel === 'string'
                  ? options.tabBarLabel
                  : typeof options.title === 'string'
                    ? options.title
                    : route.name;

              const onPress = (): void => {
                tapHaptic();
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  navigateToTab(route.key);
                }
              };

              const onLongPress = (): void => {
                emitter.emit({ type: 'tabLongPress', target: route.key });
              };

              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="tab"
                  accessibilityLabel={`${label} tab`}
                  accessibilityState={{ selected: focused }}
                  onPress={onPress}
                  onLongPress={onLongPress}
                  style={({ pressed }) => [styles.item, pressed ? styles.itemPressed : null]}
                >
                  <View style={[styles.iconPill, focused ? styles.iconPillActive : null]}>
                    {focused ? (
                      <LinearGradient
                        pointerEvents="none"
                        colors={gradients.lagoon}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={[StyleSheet.absoluteFill, { borderRadius: radii.pill }]}
                      />
                    ) : null}
                    {options.tabBarIcon?.({
                      focused,
                      color: focused ? colors.primaryText : colors.textMuted,
                      size: 20,
                    })}
                  </View>
                  <Text style={[styles.label, focused ? styles.labelActive : null]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
  },
  capsuleShadow: {
    width: '100%',
    maxWidth: 520,
    borderRadius: 35,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    ...shadows.floating,
  },
  capsule: {
    borderRadius: 35,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.78)',
    backgroundColor: 'rgba(247, 253, 253, 0.82)',
    overflow: 'hidden',
  },
  tint: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  rim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 35,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.32)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
    borderRadius: radii.lg,
    minHeight: 52,
  },
  itemPressed: { opacity: 0.7 },
  iconPill: {
    width: 48,
    height: 29,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    ...shadows.glow,
    shadowOpacity: 0.24,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    letterSpacing: 0.1,
    color: colors.textMuted,
  },
  labelActive: { color: colors.primary, fontFamily: fonts.bold },
});
