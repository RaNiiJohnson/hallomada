import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { ThemedView } from './themed-view';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Pulsing placeholder block, the mobile twin of the web `Skeleton`. */
export function Skeleton({
  width = '100%',
  height = 14,
  radius = Radius.sm,
  style,
}: {
  width?: DimensionValue;
  height?: DimensionValue;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.45, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity]);

  const pulse = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius: radius, backgroundColor: theme.muted }, pulse, style]}
    />
  );
}

/** A few lines of text, the last one shorter. */
export function SkeletonText({ lines = 2, height = 12 }: { lines?: number; height?: number }) {
  return (
    <View style={styles.text}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} height={height} width={i === lines - 1 && lines > 1 ? '60%' : '100%'} />
      ))}
    </View>
  );
}

/** Bordered surface matching `Card`, to hold skeleton content. */
function Surface({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View style={[styles.surface, { backgroundColor: theme.card, borderColor: theme.border }, style]}>{children}</View>;
}

export type SkeletonVariant = 'row' | 'job' | 'listing' | 'post' | 'provider' | 'community' | 'card';

/** One placeholder shaped like the item it stands in for. */
export function SkeletonItem({ variant = 'row' }: { variant?: SkeletonVariant }) {
  switch (variant) {
    case 'job':
      return (
        <Surface style={styles.padded}>
          <Skeleton height={18} width="70%" />
          <Skeleton height={14} width="35%" />
          <View style={styles.inline}>
            <Skeleton height={12} width={80} />
            <Skeleton height={12} width={64} />
          </View>
          <View style={styles.inline}>
            <Skeleton height={22} width={72} radius={Radius.full} />
            <Skeleton height={22} width={88} radius={Radius.full} />
          </View>
        </Surface>
      );
    case 'listing':
      return <Skeleton height={320} radius={Radius.xl} />;
    case 'post':
      return (
        <View style={styles.post}>
          <View style={styles.inline}>
            <Skeleton width={24} height={24} radius={Radius.full} />
            <Skeleton height={12} width={120} />
          </View>
          <Skeleton height={20} width="80%" />
          <SkeletonText lines={2} />
          <View style={styles.inline}>
            <Skeleton height={24} width={56} radius={Radius.full} />
            <Skeleton height={24} width={56} radius={Radius.full} />
          </View>
        </View>
      );
    case 'provider':
      return (
        <Surface style={styles.flush}>
          <Skeleton height={180} radius={0} />
          <View style={styles.providerBody}>
            <Skeleton width={44} height={44} radius={Radius.full} />
            <View style={styles.grow}>
              <Skeleton height={16} width="60%" />
              <Skeleton height={12} width="40%" />
            </View>
          </View>
        </Surface>
      );
    case 'community':
      return (
        <Surface style={styles.padded}>
          <View style={styles.row}>
            <Skeleton width={44} height={44} radius={Radius.md} />
            <View style={styles.grow}>
              <Skeleton height={16} width="55%" />
              <Skeleton height={12} width="35%" />
            </View>
          </View>
          <SkeletonText lines={2} />
        </Surface>
      );
    case 'card':
      return (
        <Surface style={styles.padded}>
          <Skeleton height={16} width="50%" />
          <SkeletonText lines={3} />
        </Surface>
      );
    case 'row':
    default:
      return (
        <Surface style={styles.padded}>
          <View style={styles.row}>
            <Skeleton width={36} height={36} radius={Radius.full} />
            <View style={styles.grow}>
              <Skeleton height={14} width="65%" />
              <Skeleton height={12} width="40%" />
            </View>
          </View>
        </Surface>
      );
  }
}

/** Stack of placeholders for a list that is loading its first page. */
export function SkeletonList({
  variant = 'row',
  count = 4,
  gap = Spacing.three,
  style,
}: {
  variant?: SkeletonVariant;
  count?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap }, style]}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonItem key={i} variant={variant} />
      ))}
    </View>
  );
}

/** Placeholder for a button whose label depends on data still loading. */
export function SkeletonButton({ width = '100%' }: { width?: DimensionValue }) {
  return <Skeleton width={width} height={48} radius={Radius.full} />;
}

/** Placeholder for a form: a label and an input per field, then the submit button. */
export function SkeletonForm({ fields = 4 }: { fields?: number }) {
  return (
    <View style={styles.form}>
      {Array.from({ length: fields }, (_, i) => (
        <View key={i} style={styles.field}>
          <Skeleton height={12} width={110} />
          <Skeleton height={48} radius={Radius.md} />
        </View>
      ))}
      <SkeletonButton />
    </View>
  );
}

/** Full-screen placeholder for a detail page: cover, title, facts and text. */
export function SkeletonDetail({ cover = true }: { cover?: boolean }) {
  return (
    <ThemedView style={styles.screen}>
      <View style={styles.detail}>
        {cover ? <Skeleton height={220} radius={Radius.lg} /> : null}
        <View style={styles.text}>
          <Skeleton height={24} width="80%" />
          <Skeleton height={14} width="45%" />
        </View>
        <View style={styles.inline}>
          <Skeleton height={36} width={110} radius={Radius.full} />
          <Skeleton height={36} width={90} radius={Radius.full} />
        </View>
        <Surface style={styles.padded}>
          {Array.from({ length: 4 }, (_, i) => (
            <View key={i} style={styles.fact}>
              <Skeleton height={12} width="30%" />
              <Skeleton height={12} width="35%" />
            </View>
          ))}
        </Surface>
        <SkeletonText lines={4} />
      </View>
    </ThemedView>
  );
}

/** Placeholder for a menu card: a column of icon + label rows. */
export function SkeletonMenu({ rows = 3 }: { rows?: number }) {
  return (
    <Surface style={styles.padded}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.row, styles.menuRow]}>
          <Skeleton width={22} height={22} radius={Radius.sm} />
          <Skeleton height={14} width={i % 2 ? '45%' : '60%'} />
        </View>
      ))}
    </Surface>
  );
}

/** Placeholder for the account screen: avatar, name, then menu groups. */
export function SkeletonAccount() {
  return (
    <View style={styles.form}>
      <View style={styles.row}>
        <Skeleton width={64} height={64} radius={Radius.full} />
        <View style={styles.grow}>
          <Skeleton height={20} width="55%" />
          <Skeleton height={12} width="70%" />
        </View>
      </View>
      <SkeletonMenu rows={3} />
      <SkeletonMenu rows={4} />
    </View>
  );
}

/** Full-screen placeholder for a form screen. */
export function SkeletonFormScreen({ fields = 4 }: { fields?: number }) {
  return (
    <ThemedView style={styles.screen}>
      <View style={styles.detail}>
        <SkeletonForm fields={fields} />
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  detail: {
    padding: Spacing.three,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  surface: { borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  padded: { padding: Spacing.three, gap: Spacing.two },
  flush: { gap: 0 },
  providerBody: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + Spacing.one, padding: Spacing.three },
  post: { paddingVertical: Spacing.three, gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  inline: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1, gap: Spacing.one + 2 },
  text: { gap: Spacing.two },
  fact: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Spacing.one },
  form: { gap: Spacing.three },
  menuRow: { paddingVertical: Spacing.one },
  field: { gap: Spacing.one + 2 },
});
