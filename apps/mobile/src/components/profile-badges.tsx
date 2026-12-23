import { api } from '@convex/_generated/api';
import { normalizeProfileBadges, type ProfileBadge } from '@hallomada/shared/profile-badges';
import { useQuery } from 'convex/react';
import { StyleSheet, View } from 'react-native';

import { Badge, type BadgeTone } from './badge';
import { Icon, type IconName } from './icon';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export const profileBadgeLabels: Record<ProfileBadge, string> = {
  service_provider: 'Prestataire de services',
  employer_hiring: 'Mon employeur recrute',
  family_hiring: 'Ma famille recrute',
  apartment_available: 'Mon appart est libre',
};

const badgeStyles: Record<ProfileBadge, { icon: IconName; tone: BadgeTone }> = {
  service_provider: { icon: 'sparkles-outline', tone: 'primary' },
  employer_hiring: { icon: 'briefcase-outline', tone: 'info' },
  family_hiring: { icon: 'people-outline', tone: 'warning' },
  apartment_available: { icon: 'home-outline', tone: 'sky' },
};

/**
 * The badges a member ticked on their profile. `compact` shows small icons
 * next to a name (posts, comments, job offers); the label stays readable by
 * screen readers.
 */
export function ProfileBadgeList({
  badges,
  compact = false,
}: {
  badges: readonly string[] | null | undefined;
  compact?: boolean;
}) {
  const shown = normalizeProfileBadges(badges);
  if (shown.length === 0) return null;
  if (!compact) {
    return (
      <>
        {shown.map((badge) => (
          <Badge
            key={badge}
            label={profileBadgeLabels[badge]}
            tone={badgeStyles[badge].tone}
            icon={badgeStyles[badge].icon}
          />
        ))}
      </>
    );
  }
  return (
    <View style={styles.compact}>
      {shown.map((badge) => (
        <CompactBadge key={badge} badge={badge} />
      ))}
    </View>
  );
}

function CompactBadge({ badge }: { badge: ProfileBadge }) {
  const theme = useTheme();
  const { background, color } = {
    primary: { background: theme.primarySoft, color: theme.primaryText },
    info: { background: theme.infoSoft, color: theme.info },
    warning: { background: theme.warningSoft, color: theme.warning },
    sky: { background: theme.sky, color: theme.skyForeground },
  }[badgeStyles[badge].tone as 'primary' | 'info' | 'warning' | 'sky'];
  return (
    <View
      accessible
      accessibilityLabel={profileBadgeLabels[badge]}
      style={[styles.dot, { backgroundColor: background }]}>
      <Icon name={badgeStyles[badge].icon} size={11} color={color} />
    </View>
  );
}

/** Same badges, loaded by member id, where only the author's id is at hand. */
export function UserProfileBadges({ userId }: { userId: string | null | undefined }) {
  const badges = useQuery(api.auth.users.getPublicBadges, userId ? { userId } : 'skip');
  return <ProfileBadgeList badges={badges} compact />;
}

const styles = StyleSheet.create({
  compact: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  dot: { padding: 3, borderRadius: Radius.full },
});
