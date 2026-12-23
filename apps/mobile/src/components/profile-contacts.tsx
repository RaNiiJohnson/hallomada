import { mailtoHref } from '@hallomada/shared/email';
import { whatsappLink } from '@hallomada/shared/providers';
import { useRouter } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';

import { Button } from './button';
import { Card } from './card';
import { SectionTitle } from './detail';
import type { IconName } from './icon';
import { ListRow } from './list-row';
import { ThemedText } from './themed-text';
import { Spacing } from '@/constants/theme';

type ContactProfile = {
  email?: string | null;
  showEmail?: boolean | null;
  hasContacts?: boolean;
  contactWhatsapp?: string | null;
  contactFacebook?: string | null;
  contactInstagram?: string | null;
  contactLinkedin?: string | null;
};

/**
 * "Me contacter": the WhatsApp, e-mail and social links a member shares. The
 * server only sends them to signed-in members; visitors get a sign-in prompt.
 */
export function ProfileContacts({
  profile,
  isSignedIn,
}: {
  profile: ContactProfile;
  isSignedIn: boolean;
}) {
  const router = useRouter();

  if (!isSignedIn) {
    if (!profile.hasContacts) return null;
    return (
      <View style={styles.block}>
        <SectionTitle title="Me contacter" icon="chatbubble-ellipses-outline" />
        <Card style={styles.block}>
          <ThemedText type="small" themeColor="textSecondary">
            Connectez-vous pour voir ses contacts.
          </ThemedText>
          <Button label="Se connecter" icon="log-in-outline" primary onPress={() => router.navigate('/account')} />
        </Card>
      </View>
    );
  }

  const email = profile.showEmail ? mailtoHref(profile.email) : null;
  const rows: { key: string; title: string; subtitle?: string; icon: IconName; url: string }[] = [];
  if (profile.contactWhatsapp) {
    rows.push({
      key: 'whatsapp',
      title: 'WhatsApp',
      subtitle: profile.contactWhatsapp,
      icon: 'logo-whatsapp',
      url: whatsappLink(profile.contactWhatsapp),
    });
  }
  if (email) {
    rows.push({ key: 'email', title: 'E-mail', subtitle: profile.email ?? undefined, icon: 'mail-outline', url: email });
  }
  if (profile.contactFacebook) {
    rows.push({ key: 'facebook', title: 'Facebook', icon: 'logo-facebook', url: profile.contactFacebook });
  }
  if (profile.contactInstagram) {
    rows.push({ key: 'instagram', title: 'Instagram', icon: 'logo-instagram', url: profile.contactInstagram });
  }
  if (profile.contactLinkedin) {
    rows.push({ key: 'linkedin', title: 'LinkedIn', icon: 'logo-linkedin', url: profile.contactLinkedin });
  }
  if (rows.length === 0) return null;

  return (
    <View style={styles.block}>
      <SectionTitle title="Me contacter" icon="chatbubble-ellipses-outline" />
      {rows.map((row) => (
        <ListRow
          key={row.key}
          icon={row.icon}
          title={row.title}
          subtitle={row.subtitle}
          subtitleLines={1}
          onPress={() => void Linking.openURL(row.url)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.two },
});
