import { api } from '@convex/_generated/api';
import { MAX_PUBLICATION_QUOTA, type PlanQuotas, type QuotaPlan } from '@convex/publicationQuotaValues';
import { useMutation, useQuery } from 'convex/react';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';

import { AdminGate } from '@/components/admin-gate';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormField } from '@/components/form-field';
import { Chip } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { longDate } from '@/lib/admin-labels';
import { errorMessage, parseDateOnly } from '@/lib/errors';

type QuotaKey = keyof PlanQuotas;

const quotaFields: { key: QuotaKey; label: string }[] = [
  { key: 'jobsPerMonth', label: 'Offres d’emploi par mois' },
  { key: 'listingsPerMonth', label: 'Annonces immobilières par mois' },
  { key: 'providersPerMonth', label: 'Pages prestataire par mois' },
  { key: 'applicationsPerMonth', label: 'Candidatures par mois (emploi + dossier)' },
];

const plans: Record<QuotaPlan, { title: string; description: string }> = {
  free: { title: 'Plan Gratuit', description: 'Membres sans abonnement.' },
  premium: { title: 'Plan Premium', description: 'Membres abonnés (tout le monde pour le moment).' },
};

export default function QuotasScreen() {
  return (
    <AdminGate>
      <Quotas />
    </AdminGate>
  );
}

function Quotas() {
  const quotas = useQuery(api.publicationQuotas.get, {});
  const program = useQuery(api.founders.getProgram, {});

  return (
    <ThemedView style={styles.container}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ThemedText type="small" themeColor="textSecondary">
          Limites appliquées côté serveur. Tant que Premium est offert à tous, ce sont les chiffres Premium qui
          s’appliquent.
        </ThemedText>
        {quotas === undefined ? (
          <ActivityIndicator style={styles.loader} />
        ) : (
          <>
            <QuotaForm plan="free" initial={quotas.free} />
            <QuotaForm plan="premium" initial={quotas.premium} />
          </>
        )}
        {program === undefined ? <ActivityIndicator style={styles.loader} /> : <FounderProgramForm {...program} />}
      </ScrollView>
    </ThemedView>
  );
}

type FieldState = { text: string; unlimited: boolean };

function QuotaForm({ plan, initial }: { plan: QuotaPlan; initial: PlanQuotas }) {
  const update = useMutation(api.publicationQuotas.update);
  const [fields, setFields] = useState(() =>
    Object.fromEntries(
      quotaFields.map(({ key }) => [key, { text: initial[key]?.toString() ?? '', unlimited: initial[key] === null }]),
    ) as Record<QuotaKey, FieldState>,
  );
  const [saving, setSaving] = useState(false);

  const parse = (field: FieldState) => {
    if (field.unlimited) return null;
    const value = Number(field.text.trim());
    return Number.isInteger(value) && value >= 1 && value <= MAX_PUBLICATION_QUOTA ? value : undefined;
  };
  const invalid = quotaFields.filter(({ key }) => parse(fields[key]) === undefined);

  const setField = (key: QuotaKey, next: Partial<FieldState>) =>
    setFields((current) => ({ ...current, [key]: { ...current[key], ...next } }));

  const save = async () => {
    if (invalid.length) return;
    setSaving(true);
    try {
      await update({
        plan,
        jobsPerMonth: parse(fields.jobsPerMonth)!,
        listingsPerMonth: parse(fields.listingsPerMonth)!,
        providersPerMonth: parse(fields.providersPerMonth)!,
        applicationsPerMonth: parse(fields.applicationsPerMonth)!,
      });
      Alert.alert('Quotas enregistrés', plans[plan].title);
    } catch (error) {
      Alert.alert('Enregistrement impossible', errorMessage(error, 'Les quotas n’ont pas pu être enregistrés.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.cardHeader}>
        <ThemedText type="heading">{plans[plan].title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {plans[plan].description}
        </ThemedText>
      </View>
      {quotaFields.map(({ key, label }) => {
        const field = fields[key];
        const error = parse(field) === undefined ? `Nombre entier entre 1 et ${MAX_PUBLICATION_QUOTA}.` : undefined;
        return (
          <View key={key} style={styles.field}>
            <FormField
              label={label}
              value={field.unlimited ? '' : field.text}
              placeholder={field.unlimited ? 'Illimité' : undefined}
              editable={!field.unlimited}
              keyboardType="number-pad"
              onChangeText={(text) => setField(key, { text })}
              error={error}
            />
            <View style={styles.chip}>
              <Chip
                label="Illimité"
                check
                selected={field.unlimited}
                onPress={() => setField(key, { unlimited: !field.unlimited })}
              />
            </View>
          </View>
        );
      })}
      <Button
        label="Enregistrer"
        primary
        loading={saving}
        disabled={invalid.length > 0}
        onPress={() => void save()}
      />
    </Card>
  );
}

function toDateInput(timestamp: number | null) {
  return timestamp === null ? '' : new Date(timestamp).toISOString().slice(0, 10);
}

function FounderProgramForm({ closesAt, count, max }: { closesAt: number | null; count: number; max: number }) {
  const setClosesAt = useMutation(api.founders.setProgramClosesAt);
  const [date, setDate] = useState(toDateInput(closesAt));
  const [saving, setSaving] = useState(false);
  const parsed = parseDateOnly(date);

  const save = async (value: number | null) => {
    setSaving(true);
    try {
      await setClosesAt({ closesAt: value });
      Alert.alert('Programme fondateur mis à jour');
    } catch (error) {
      Alert.alert('Mise à jour impossible', errorMessage(error, 'Impossible de mettre à jour le programme fondateur.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.cardHeader}>
        <ThemedText type="heading">Programme Membre fondateur</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Les {max} premiers membres dont une annonce ou une offre est validée reçoivent le badge, avec un numéro.
          Fixez une date de fin pour fermer le programme plus tôt. Le badge se donne ou se retire aussi depuis Membres.
        </ThemedText>
      </View>
      <ThemedText type="smallBold">
        {count} / {max} places attribuées
      </ThemedText>
      <ThemedText type="small">
        {closesAt === null ? 'Statut : ouvert, sans date de fin.' : `Statut : se termine le ${longDate(closesAt)}.`}
      </ThemedText>
      <FormField
        label="Date de fin"
        value={date}
        onChangeText={setDate}
        placeholder="AAAA-MM-JJ"
        keyboardType="numbers-and-punctuation"
        autoCorrect={false}
        error={parsed === null ? 'Format attendu : AAAA-MM-JJ.' : undefined}
      />
      <View style={styles.buttons}>
        <Button
          label="Enregistrer la date"
          primary
          loading={saving}
          disabled={!parsed}
          // The program closes at midnight UTC at the start of the chosen day, as on the web.
          onPress={() => parsed && void save(Date.parse(`${parsed}T00:00:00Z`))}
          style={styles.flex}
        />
        {closesAt !== null ? (
          <Button
            label="Retirer la date"
            variant="outline"
            disabled={saving}
            onPress={() => {
              setDate('');
              void save(null);
            }}
            style={styles.flex}
          />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  scroll: { flex: 1, maxWidth: MaxContentWidth },
  content: { padding: Spacing.three, paddingBottom: Spacing.six, gap: Spacing.three },
  loader: { marginVertical: Spacing.four },
  card: { gap: Spacing.three },
  cardHeader: { gap: Spacing.one },
  field: { gap: Spacing.two },
  chip: { flexDirection: 'row' },
  buttons: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});
