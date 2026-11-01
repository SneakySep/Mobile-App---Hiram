/**
 * Floating Liquid Glass bottom sheet.
 *
 * The sheet floats above the dimmed screen with a translucent material, a
 * bright rim, and a grabber. It stays a transparent Modal so the same code
 * works on native and web without a gesture dependency.
 */

import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, gradients, radii, shadows, spacing } from '@/theme';
import { X } from './icons';
import { Text } from './Text';

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string | null;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const CAN_BLUR = Platform.OS !== 'android';

export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: SheetProps): React.JSX.Element {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      presentationStyle="overFullScreen"
    >
      <View style={styles.root} accessibilityViewIsModal>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={styles.backdrop}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.anchor}
          pointerEvents="box-none"
        >
          <View style={[styles.sheetShadow, { marginBottom: Math.max(insets.bottom, spacing.sm) }]}>
            <View style={styles.sheet}>
              {CAN_BLUR ? (
                <BlurView
                  intensity={64}
                  tint="light"
                  pointerEvents="none"
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
              <View pointerEvents="none" style={styles.tint} />
              <LinearGradient
                pointerEvents="none"
                colors={gradients.sheen}
                locations={[0, 0.4, 0.78]}
                start={{ x: 0.08, y: 0 }}
                end={{ x: 0.92, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View pointerEvents="none" style={styles.rim} />

              <View style={styles.grabber} />

              <View style={styles.header}>
                <View style={styles.headerText}>
                  <Text style={styles.title}>{title}</Text>
                  {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  onPress={onClose}
                  hitSlop={8}
                  style={({ pressed }) => [styles.close, pressed ? styles.closePressed : null]}
                >
                  <X size={17} color={colors.textMuted} strokeWidth={2.2} />
                </Pressable>
              </View>

              <ScrollView
                style={styles.body}
                contentContainerStyle={styles.bodyContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {children}
              </ScrollView>

              {footer ? <View style={styles.footer}>{footer}</View> : null}
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.overlay,
  },
  anchor: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  sheetShadow: {
    width: '100%',
    maxWidth: 568,
    alignSelf: 'center',
    maxHeight: '92%',
    borderRadius: radii.xxl,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    ...shadows.floating,
  },
  sheet: {
    maxHeight: '100%',
    backgroundColor: 'rgba(242, 251, 252, 0.88)',
    borderRadius: radii.xxl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.72)',
    paddingHorizontal: spacing.lg + 4,
    paddingTop: spacing.sm,
    overflow: 'hidden',
  },
  tint: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  rim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radii.xxl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  grabber: {
    width: 42,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(8, 30, 38, 0.18)',
    alignSelf: 'center',
    marginTop: 2,
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  headerText: { flex: 1, gap: 3 },
  title: {
    fontFamily: fonts.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.55,
    color: colors.text,
  },
  subtitle: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  close: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closePressed: { opacity: 0.65, transform: [{ scale: 0.95 }] },
  body: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  bodyContent: { gap: spacing.lg, paddingBottom: spacing.sm },
  footer: {
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
});
