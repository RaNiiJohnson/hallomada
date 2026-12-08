import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FormField } from '@/components/form-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { requireAuthClient } from '@/lib/backend';

/**
 * Opened from the reset e-mail through hallomada://auth/reset-password?token=…
 * (the web reset page hands the token over to the app).
 */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const authClient = requireAuthClient();
  const { token, error: linkError } = useLocalSearchParams<{ token?: string; error?: string }>();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [expired, setExpired] = useState(false);

  async function submit() {
    if (!token) return;
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (password !== confirm) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setPending(true);
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setPending(false);
    if (!error) {
      setDone(true);
    } else if (error.code === 'INVALID_TOKEN') {
      setExpired(true);
    } else {
      setError(error.message ?? 'Échec de la réinitialisation.');
    }
  }

  if (!token || linkError || expired) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.content}>
          <ThemedText type="subtitle">Lien invalide</ThemedText>
          <ThemedText>Ce lien de réinitialisation est invalide ou a expiré.</ThemedText>
          <Button
            label="Demander un nouveau lien"
            primary
            onPress={() => router.replace('/auth/forgot-password')}
          />
        </View>
      </ThemedView>
    );
  }

  if (done) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.content}>
          <ThemedText type="subtitle">Mot de passe mis à jour</ThemedText>
          <ThemedText>Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.</ThemedText>
          <Button label="Se connecter" primary onPress={() => router.dismissTo('/account')} />
        </View>
      </ThemedView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ThemedView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ThemedText themeColor="textSecondary">Choisissez votre nouveau mot de passe.</ThemedText>
          <FormField
            label="Nouveau mot de passe"
            hint="8 caractères minimum."
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <FormField
            label="Confirmer le mot de passe"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            onSubmitEditing={submit}
          />
          {error ? <ThemedText type="small" themeColor="destructive">{error}</ThemedText> : null}
          <Button
            label="Mettre à jour le mot de passe"
            primary
            loading={pending}
            disabled={pending}
            onPress={submit}
          />
        </ScrollView>
      </ThemedView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
});
