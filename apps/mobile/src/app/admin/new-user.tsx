import { api } from '@convex/_generated/api';
import { useMutation } from 'convex/react';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { AdminGate } from '@/components/admin-gate';
import { Button } from '@/components/button';
import { FormField } from '@/components/form-field';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { type AdminRole, type AdminUserType, roleLabels, userTypeLabels } from '@/lib/admin-labels';
import { errorMessage } from '@/lib/errors';

const MIN_PASSWORD = 8;

const roles: { value: AdminRole; label: string }[] = [
  { value: 'user', label: roleLabels.user },
  { value: 'admin', label: roleLabels.admin },
];
const types: { value: AdminUserType; label: string }[] = [
  { value: 'seeker', label: userTypeLabels.seeker },
  { value: 'provider', label: userTypeLabels.provider },
  { value: 'admin', label: userTypeLabels.admin },
];

export default function NewUserScreen() {
  return (
    <AdminGate>
      <NewUserForm />
    </AdminGate>
  );
}

function NewUserForm() {
  const router = useRouter();
  const createUser = useMutation(api.auth.admin.createUser);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('user');
  const [userType, setUserType] = useState<AdminUserType>('seeker');
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const next = {
      name: name.trim() ? undefined : 'Le nom est requis.',
      email: /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : 'Adresse e-mail invalide.',
      password: password.length >= MIN_PASSWORD ? undefined : `Au moins ${MIN_PASSWORD} caractères.`,
    };
    setErrors(next);
    if (next.name || next.email || next.password) return;

    setSaving(true);
    try {
      await createUser({ name: name.trim(), email: email.trim().toLowerCase(), password, role, userType });
      router.back();
      Alert.alert('Compte créé', `${name.trim()} peut maintenant se connecter.`);
    } catch (error) {
      Alert.alert('Création impossible', errorMessage(error, 'Le compte n’a pas pu être créé (e-mail déjà utilisé ?).'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ThemedText type="small" themeColor="textSecondary">
          Le compte est créé avec une adresse e-mail déjà vérifiée. Communiquez le mot de passe au membre.
        </ThemedText>
        <FormField label="Nom" value={name} onChangeText={setName} error={errors.name} autoComplete="off" />
        <FormField
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
        />
        <FormField
          label="Mot de passe"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          hint={`Au moins ${MIN_PASSWORD} caractères.`}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
        />
        <View style={styles.group}>
          <ThemedText type="smallBold">Rôle</ThemedText>
          <Segmented options={roles} value={role} onChange={setRole} />
        </View>
        <View style={styles.group}>
          <ThemedText type="smallBold">Type de compte</ThemedText>
          <Segmented options={types} value={userType} onChange={setUserType} />
        </View>
        <Button label="Créer le compte" icon="person-add-outline" primary loading={saving} onPress={() => void submit()} />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  scroll: { flex: 1, maxWidth: MaxContentWidth },
  content: { padding: Spacing.three, paddingBottom: Spacing.six, gap: Spacing.three },
  group: { gap: Spacing.two },
});
