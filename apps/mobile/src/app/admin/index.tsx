import { api } from '@convex/_generated/api';
import { useQuery } from 'convex/react';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AdminGate } from '@/components/admin-gate';
import { Avatar } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Skeleton } from '@/components/skeleton';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { longDate, roleLabels } from '@/lib/admin-labels';
import { timeAgo } from '@/lib/time';

const DAY = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 7;

export default function AdminScreen() {
  return (
    <AdminGate>
      <Dashboard />
    </AdminGate>
  );
}

function Dashboard() {
  const router = useRouter();
  const theme = useTheme();
  // Fixed once per visit so the query arguments stay stable.
  const [range] = useState(() => {
    const asOf = Date.now();
    return { windowStart: asOf - WINDOW_DAYS * DAY, asOf };
  });
  const dashboard = useQuery(api.auth.admin.getDashboard, range);
  const pending = useQuery(api.publicationModeration.getPendingCount, {});
  const openReports = useQuery(api.reports.countOpen, {});

  const go = (href: Href) => () => router.push(href);

  return (
    <ThemedView style={styles.container}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {pending ? (
          <Card onPress={go('/admin/moderation')} style={[styles.alert, { borderColor: theme.warning }]}>
            <Icon name="alert-circle-outline" size={22} color={theme.warning} />
            <View style={styles.flex}>
              <ThemedText type="smallBold">
                {pending >= 100 ? '99+' : pending} publication{pending > 1 ? 's attendent' : ' attend'} une validation
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Ouvrir la file de modération
              </ThemedText>
            </View>
            <Icon name="chevron-forward" size={18} themeColor="textSecondary" />
          </Card>
        ) : null}

        {dashboard === undefined ? (
          <View style={styles.metrics}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.metric}>
                <Skeleton height={76} radius={Radius.lg} />
              </View>
            ))}
          </View>
        ) : (
          <>
            <View style={styles.metrics}>
              <Metric label="Membres" value={dashboard.totalMembers} />
              <Metric label={`Nouveaux (${WINDOW_DAYS} j)`} value={dashboard.newMembers} />
              <Metric label="Bannis" value={dashboard.bannedMembers} />
            </View>
            <ThemedText type="caption" themeColor="textSecondary">
              Nouveaux inscrits depuis le {longDate(dashboard.windowStart)}
            </ThemedText>
          </>
        )}

        <Section title="Gestion">
          <ListRow
            icon="people-outline"
            title="Membres"
            subtitle="Rechercher, bannir, changer le rôle ou le type"
            onPress={go('/admin/users')}
          />
          <ListRow
            icon="shield-checkmark-outline"
            title="Modération"
            subtitle={moderationSubtitle(pending, openReports)}
            highlighted={Boolean(pending || openReports)}
            onPress={go('/admin/moderation')}
          />
          <ListRow
            icon="speedometer-outline"
            title="Quotas & programme fondateur"
            subtitle="Limites mensuelles Gratuit et Premium"
            onPress={go('/admin/quotas')}
          />
          <ListRow
            icon="receipt-outline"
            title="Journal d’audit"
            subtitle="Actions des administrateurs"
            onPress={go('/admin/audit')}
          />
        </Section>

        {dashboard && dashboard.recentMembers.length > 0 ? (
          <Section title="Derniers inscrits">
            {dashboard.recentMembers.map((member) => (
              <Card key={member.id} style={styles.member}>
                <Avatar uri={member.image} name={member.name} size={40} />
                <View style={styles.flex}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {member.name}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {member.email}
                  </ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary">
                    Inscrit {timeAgo(member.createdAt)}
                  </ThemedText>
                </View>
                <View style={styles.badges}>
                  {member.role === 'admin' ? <Badge label={roleLabels.admin} tone="primary" /> : null}
                  {member.banned ? <Badge label="Banni" tone="danger" /> : null}
                </View>
              </Card>
            ))}
            <ListRow icon="list-outline" title="Voir tous les membres" onPress={go('/admin/users')} />
          </Section>
        ) : null}
      </ScrollView>
    </ThemedView>
  );
}

function moderationSubtitle(pending: number | undefined, reports: number | undefined) {
  const parts = [
    pending ? `${pending} en attente` : null,
    reports ? `${reports} signalement${reports > 1 ? 's' : ''}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Publications et signalements';
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <Card style={styles.metric}>
      <ThemedText type="subtitle">{value.toLocaleString('fr-FR')}</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary" numberOfLines={2}>
        {label}
      </ThemedText>
    </Card>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="caption" themeColor="textSecondary" style={styles.sectionTitle}>
        {title.toUpperCase()}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  scroll: { flex: 1, maxWidth: MaxContentWidth },
  content: { padding: Spacing.three, paddingBottom: Spacing.six, gap: Spacing.three },
  alert: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flex: { flex: 1, gap: 2 },
  metrics: { flexDirection: 'row', gap: Spacing.two },
  metric: { flex: 1, gap: Spacing.one },
  section: { gap: Spacing.two, marginTop: Spacing.two },
  sectionTitle: { letterSpacing: 0.8, marginLeft: Spacing.one },
  member: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  badges: { gap: Spacing.one, alignItems: 'flex-end' },
});
