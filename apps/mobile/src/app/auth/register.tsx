import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FormField } from '@/components/form-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { requireAuthClient } from '@/lib/backend';
import { openWeb } from '@/lib/web';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterScreen() {
  const router = useRouter();
  const authClient = requireAuthClient();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resent, setResent] = useState<'ok' | 'failed' | null>(null);

  function validate() {
    if (name.trim().length < 2) return 'Le nom doit contenir au moins 2 caractères.';
    if (!EMAIL_PATTERN.test(email.trim())) return 'Adresse e-mail invalide.';
    if (password.length < 8) return 'Le mot de passe doit contenir au moins 8 caractères.';
    if (password !== confirm) return 'Les mots de passe ne correspondent pas.';
    return null;
  }

  async function submit() {
    // The keyboard "submit" key bypasses the disabled button.
    if (pending) return;
    const invalid = validate();
    setError(invalid);
    if (invalid) return;
    setPending(true);
    try {
      const { error } = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
        // The Expo plugin turns "/" into a hallomada:// link, so the verification
        // e-mail brings the user back to the app.
        callbackURL: '/',
      });
      if (error) {
        // Better Auth messages are in English: only show French text.
        setError(
          error.code === 'USER_ALREADY_EXISTS' || error.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'
            ? 'Un compte existe déjà avec cette adresse e-mail.'
            : error.code === 'PASSWORD_TOO_SHORT'
              ? 'Le mot de passe doit contenir au moins 8 caractères.'
              : error.code === 'PASSWORD_TOO_LONG'
                ? 'Le mot de passe est trop long.'
                : error.code === 'INVALID_EMAIL'
                  ? 'Adresse e-mail invalide.'
                  : error.status === 429
                    ? 'Trop de tentatives. Réessayez dans quelques minutes.'
                    : 'Inscription échouée. Réessayez.',
        );
        return;
      }
      setSentTo(email.trim());
    } catch {
      setError('Connexion impossible. Vérifiez votre réseau et réessayez.');
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    if (!sentTo || pending) return;
    setPending(true);
    setResent(null);
    try {
      const { error } = await authClient.sendVerificationEmail({ email: sentTo, callbackURL: '/' });
      setResent(error ? 'failed' : 'ok');
    } catch {
      setResent('failed');
    } finally {
      setPending(false);
    }
  }

  if (sentTo) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.content}>
          <ThemedText type="subtitle">Vérifiez votre e-mail</ThemedText>
          <ThemedText>
            Un e-mail de vérification a été envoyé à {sentTo}. Cliquez sur le lien pour activer votre
            compte, puis connectez-vous.
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Vous ne voyez pas l&apos;e-mail ? Pensez à vérifier votre dossier spam.
          </ThemedText>
          {/* dismissTo, not back: the form may have been opened from the home page, not the sign-in screen. */}
          <Button label="Se connecter" primary onPress={() => router.dismissTo('/account')} />
          <Button label="Renvoyer l'e-mail" loading={pending} disabled={pending} onPress={resend} />
          {resent ? (
            <ThemedText type="small" themeColor={resent === 'ok' ? 'primaryText' : 'destructive'}>
              {resent === 'ok' ? 'E-mail renvoyé.' : "Impossible d'envoyer l'e-mail. Réessayez plus tard."}
            </ThemedText>
          ) : null}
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
          <ThemedText themeColor="textSecondary">
            Rejoignez la communauté et publiez vos annonces.
          </ThemedText>
          <FormField label="Nom" value={name} onChangeText={setName} autoComplete="name" placeholder="Dupont" />
          <FormField
            label="E-mail"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholder="nom@exemple.com"
          />
          <FormField
            label="Mot de passe"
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
          <Button label="Créer un compte" primary loading={pending} disabled={pending} onPress={submit} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            En créant un compte, vous acceptez les{' '}
            <ThemedText type="small" themeColor="primaryText" onPress={() => openWeb('/terms')}>
              conditions d&apos;utilisation
            </ThemedText>{' '}
            et la{' '}
            <ThemedText type="small" themeColor="primaryText" onPress={() => openWeb('/privacy')}>
              politique de confidentialité
            </ThemedText>
            .
          </ThemedText>
          <View style={styles.signIn}>
            <ThemedText type="small" themeColor="textSecondary">
              Déjà un compte ?
            </ThemedText>
            <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.dismissTo('/account')}>
              <ThemedText type="linkPrimary">Se connecter</ThemedText>
            </Pressable>
          </View>
        </ScrollView>
      </ThemedView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  center: { textAlign: 'center' },
  signIn: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'baseline', gap: Spacing.one },
});
