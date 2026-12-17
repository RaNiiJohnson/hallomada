import { api } from '@convex/_generated/api';
import type { Doc } from '@convex/_generated/dataModel';
import { MAX_LENGTH } from '@convex/utils/limits';
import { REJECTION_REASONS, type RejectionReason } from '@convex/publicationModerationValues';
import { useMutation, usePaginatedQuery, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AdminGate } from '@/components/admin-gate';
import { Badge } from '@/components/badge';
import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { FormField } from '@/components/form-field';
import { Icon } from '@/components/icon';
import { PaginatedList } from '@/components/paginated-list';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { SkeletonList } from '@/components/skeleton';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { publicationTypeLabels, reportReasonLabels, reportTargetLabels } from '@/lib/admin-labels';
import { errorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/job-labels';
import { rejectionReasonLabels } from '@/lib/rejection-reasons';
import { openWebPath } from '@/lib/routes';
import { timeAgo } from '@/lib/time';

const PAGE_SIZE = 20;

type ReportFilter = 'new' | 'handled' | 'all';
const reportFilters: { value: ReportFilter; label: string }[] = [
  { value: 'new', label: 'Nouveaux' },
  { value: 'handled', label: 'Traités' },
  { value: 'all', label: 'Tous' },
];

export default function ModerationScreen() {
  return (
    <AdminGate>
      <Moderation />
    </AdminGate>
  );
}

function Moderation() {
  const [filter, setFilter] = useState<ReportFilter>('new');
  const { results, status, loadMore } = usePaginatedQuery(
    api.reports.list,
    filter === 'all' ? {} : { status: filter },
    { initialNumItems: PAGE_SIZE },
  );

  const header = (
    <View style={styles.header}>
      <PendingPublications />
      <SectionTitle title="Signalements" />
      <Segmented options={reportFilters} value={filter} onChange={setFilter} />
    </View>
  );

  return (
    <PaginatedList
      header={header}
      results={results}
      status={status}
      loadMore={loadMore}
      pageSize={PAGE_SIZE}
      empty={{
        icon: 'flag-outline',
        title: filter === 'new' ? 'Aucun nouveau signalement' : 'Aucun signalement',
        description: 'Les signalements envoyés par les membres apparaîtront ici.',
      }}
      renderItem={(report) => <ReportCard report={report} />}
      skeleton="card"
    />
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <ThemedText type="caption" themeColor="textSecondary" style={styles.sectionTitle}>
      {title.toUpperCase()}
    </ThemedText>
  );
}

function PendingPublications() {
  const router = useRouter();
  const pending = useQuery(api.publicationModeration.listPending, {});
  const decide = useMutation(api.publicationModeration.decide);
  const [busyId, setBusyId] = useState<string | null>(null);
  type Item = NonNullable<typeof pending>[number];
  const [rejecting, setRejecting] = useState<Item | null>(null);
  const run = async (item: Item, decision: 'approved' | 'rejected', rejection?: Rejection) => {
    setBusyId(item.resource.id);
    try {
      await decide({ resource: item.resource, decision, ...(rejection ? { rejection } : {}) });
      if (decision === 'rejected') setRejecting(null);
    } catch (error) {
      Alert.alert('Action impossible', errorMessage(error, 'La décision n’a pas pu être enregistrée.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={styles.section}>
      <SectionTitle title={`Publications en attente${pending?.length ? ` (${pending.length})` : ''}`} />
      {pending === undefined ? (
        <SkeletonList variant="card" count={2} gap={Spacing.two} />
      ) : pending.length === 0 ? (
        <EmptyState icon="checkmark-done-outline" title="Rien à valider" description="Toutes les publications ont été traitées." />
      ) : (
        pending.map((item) => (
          <Card key={item.resource.id} style={styles.card}>
            <View style={styles.badges}>
              <Badge label={publicationTypeLabels[item.resource.type]} />
              {item.priority ? <Badge label="Prioritaire" tone="warning" icon="star-outline" /> : null}
            </View>
            <Pressable accessibilityRole="link" onPress={() => openWebPath(router, item.href)}>
              <ThemedText type="smallBold" style={styles.link}>
                {item.title}
              </ThemedText>
            </Pressable>
            <ThemedText type="caption" themeColor="textSecondary">
              {item.authorName ? `${item.authorName} · ` : ''}Soumis {timeAgo(item.submittedAt)}
            </ThemedText>
            {'rental' in item && item.rental ? <PendingRental rental={item.rental} /> : null}
            <View style={styles.buttons}>
              <Button
                label="Approuver"
                icon="checkmark"
                primary
                size="sm"
                loading={busyId === item.resource.id}
                // The server refuses an ended sublet: it can only be rejected.
                disabled={busyId !== null || ('rental' in item && item.rental?.ended === true)}
                onPress={() => void run(item, 'approved')}
                style={styles.flex}
              />
              <Button
                label="Rejeter"
                icon="close"
                variant="outline"
                size="sm"
                disabled={busyId !== null}
                onPress={() => setRejecting(item)}
                style={styles.flex}
              />
            </View>
          </Card>
        ))
      )}
      <RejectSheet
        key={rejecting?.resource.id ?? 'closed'}
        title={rejecting?.title ?? null}
        saving={rejecting !== null && busyId === rejecting.resource.id}
        onClose={() => setRejecting(null)}
        onConfirm={(rejection) => {
          if (rejecting) void run(rejecting, 'rejected', rejection);
        }}
      />
    </View>
  );
}

type Rejection = { reason: RejectionReason; note?: string };

type PendingRentalInfo = {
  kind: 'successor' | 'sublet';
  availableFrom?: number;
  availableUntil?: number;
  landlordConsent: boolean;
  ended: boolean;
};

const rentalKindLabels = {
  successor: 'Reprise de bail (Nachmieter)',
  sublet: 'Sous-location (Zwischenmiete)',
} as const;

/** What to check before approving a lease takeover or a sublet. */
function PendingRental({ rental }: { rental: PendingRentalInfo }) {
  const theme = useTheme();
  const dates =
    rental.availableUntil === undefined
      ? null
      : rental.availableFrom === undefined
        ? `Jusqu'au ${formatDate(rental.availableUntil)}`
        : `Du ${formatDate(rental.availableFrom)} au ${formatDate(rental.availableUntil)}`;
  return (
    <View style={[styles.rental, { backgroundColor: theme.muted }]}>
      <ThemedText type="smallBold">{rentalKindLabels[rental.kind]}</ThemedText>
      {dates ? (
        <ThemedText type="small" themeColor="textSecondary">
          {dates}
        </ThemedText>
      ) : null}
      <View style={styles.rentalRow}>
        <Icon
          name={rental.landlordConsent ? 'checkmark-circle' : 'close-circle'}
          size={16}
          color={rental.landlordConsent ? theme.primary : theme.destructive}
        />
        <ThemedText type="small" style={styles.flex}>
          {rental.landlordConsent ? "Accord du propriétaire confirmé par l'auteur" : 'Accord du propriétaire non confirmé'}
        </ThemedText>
      </View>
      {rental.ended ? (
        <View style={styles.rentalRow}>
          <Icon name="warning-outline" size={16} color={theme.warning} />
          <ThemedText type="small" style={[styles.flex, { color: theme.warning }]}>
            Date de fin dépassée : cette annonce ne peut plus être validée.
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

/** Asks why a publication is rejected: the author gets it in their notification (DSA Art. 17). */
function RejectSheet({
  title,
  saving,
  onClose,
  onConfirm,
}: {
  title: string | null;
  saving: boolean;
  onClose: () => void;
  onConfirm: (rejection: Rejection) => void;
}) {
  const theme = useTheme();
  const [reason, setReason] = useState<RejectionReason>();
  const [note, setNote] = useState('');
  const trimmed = note.trim();
  const canConfirm = reason !== undefined && (reason !== 'other' || trimmed.length > 0);

  return (
    <BottomSheet visible={title !== null} onClose={() => !saving && onClose()} title="Rejeter la publication">
      <ScrollView contentContainerStyle={styles.sheet} keyboardShouldPersistTaps="handled">
        <ThemedText type="small" themeColor="textSecondary">
          {title} — l’auteur recevra ce motif dans sa notification, avec la possibilité de contester.
        </ThemedText>
        <Card padded={false}>
          {REJECTION_REASONS.map((value, index) => {
            const selected = value === reason;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setReason(value)}
                style={[
                  styles.reason,
                  index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border },
                ]}>
                <ThemedText type="small" style={styles.flex}>
                  {rejectionReasonLabels[value]}
                </ThemedText>
                <Icon
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={selected ? theme.primary : theme.textSecondary}
                />
              </Pressable>
            );
          })}
        </Card>
        <FormField
          label={reason === 'other' ? 'Message à l’auteur (obligatoire)' : 'Message à l’auteur (facultatif)'}
          placeholder="Ce qu’il faut corriger pour que la publication soit acceptée…"
          multiline
          maxLength={MAX_LENGTH.moderationNote}
          value={note}
          onChangeText={setNote}
        />
        <Button
          label="Rejeter"
          icon="close"
          variant="destructive"
          loading={saving}
          disabled={!canConfirm}
          onPress={() => reason && onConfirm({ reason, ...(trimmed ? { note: trimmed } : {}) })}
        />
      </ScrollView>
    </BottomSheet>
  );
}

function ReportCard({ report }: { report: Doc<'reports'> }) {
  const router = useRouter();
  const markHandled = useMutation(api.reports.markHandled);
  const [saving, setSaving] = useState(false);

  const handle = async () => {
    setSaving(true);
    try {
      await markHandled({ reportId: report._id });
    } catch (error) {
      Alert.alert('Action impossible', errorMessage(error, 'Le signalement n’a pas pu être mis à jour.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.badges}>
        <Badge label={reportReasonLabels[report.reason]} tone="danger" />
        <Badge label={reportTargetLabels[report.targetType]} />
        {report.status === 'handled' ? <Badge label="Traité" tone="primary" icon="checkmark" /> : null}
      </View>
      <Pressable accessibilityRole="link" onPress={() => openWebPath(router, report.targetHref)}>
        <ThemedText type="smallBold" style={styles.link}>
          {report.targetLabel}
        </ThemedText>
      </Pressable>
      {report.details ? <ThemedText type="small">{report.details}</ThemedText> : null}
      <ThemedText type="caption" themeColor="textSecondary">
        Signalé par {report.reporterName ?? 'un membre'} · {timeAgo(report.reportedAt)}
      </ThemedText>
      {report.status === 'handled' && report.handledAt ? (
        <ThemedText type="caption" themeColor="textSecondary">
          Traité par {report.handledByName ?? 'un administrateur'} · {timeAgo(report.handledAt)}
        </ThemedText>
      ) : (
        <Button
          label="Marquer comme traité"
          icon="checkmark-done-outline"
          variant="outline"
          size="sm"
          loading={saving}
          onPress={() => void handle()}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.three, marginBottom: Spacing.one },
  section: { gap: Spacing.two },
  sectionTitle: { letterSpacing: 0.8, marginLeft: Spacing.one, marginTop: Spacing.one },
  card: { gap: Spacing.two },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
  link: { textDecorationLine: 'underline' },
  buttons: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  rental: { gap: Spacing.one, padding: Spacing.two, borderRadius: Radius.md },
  rentalRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  sheet: { gap: Spacing.three },
  reason: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three },
});
