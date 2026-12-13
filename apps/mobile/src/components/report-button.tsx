import { useConvexAuth } from 'convex/react';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { Icon } from './icon';
import { ThemedText } from './themed-text';
import { Spacing } from '@/constants/theme';
import { SUPPORT_EMAIL, webUrl } from '@/lib/web';

export type ReportTargetType = 'post' | 'job' | 'listing' | 'community' | 'provider';

/**
 * Opens the report form for a piece of content. Signed-out visitors choose
 * between signing in and reporting by email (DSA art. 16), like on the web.
 * `path` is the content's web path, put in the email. `compact` renders a
 * bare flag icon for icon-only action rows.
 */
export function ReportButton({
  type,
  id,
  title,
  path,
  compact,
}: {
  type: ReportTargetType;
  id: string;
  title?: string;
  path: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const [guestSheet, setGuestSheet] = useState(false);

  const open = () =>
    isAuthenticated
      ? router.push({ pathname: '/report', params: { type, id, ...(title ? { title } : {}) } })
      : setGuestSheet(true);

  const signIn = () => {
    setGuestSheet(false);
    router.navigate('/account');
  };

  const reportByEmail = () => {
    setGuestSheet(false);
    const subject = 'Signalement d’un contenu sur Hallomada';
    const body = [
      `Lien du contenu : ${webUrl(path) ?? title ?? path}`,
      '',
      'Raison pour laquelle ce contenu me paraît illicite :',
      '',
      '',
      'Mon nom :',
      '',
      'Je déclare que ce signalement est fait de bonne foi et que les informations qu’il contient sont exactes et complètes.',
    ].join('\n');
    void Linking.openURL(
      `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    );
  };

  return (
    <>
      {compact ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Signaler"
          hitSlop={6}
          onPress={open}
          style={({ pressed }) => [styles.icon, pressed && styles.pressed]}>
          <Icon name="flag-outline" size={17} themeColor="textSecondary" />
        </Pressable>
      ) : (
        <Button label="Signaler" icon="flag-outline" variant="ghost" onPress={open} />
      )}
      <BottomSheet visible={guestSheet} onClose={() => setGuestSheet(false)} title="Signaler ce contenu">
        <View style={styles.sheet}>
          <ThemedText type="small" themeColor="textSecondary">
            Connectez-vous pour signaler ce contenu en quelques clics. Sans compte, vous pouvez aussi le
            signaler par e-mail.
          </ThemedText>
          <Button primary icon="log-in-outline" label="Se connecter pour signaler" onPress={signIn} />
          <Button variant="outline" icon="mail-outline" label="Signaler par e-mail" onPress={reportByEmail} />
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  sheet: { gap: Spacing.three },
});
