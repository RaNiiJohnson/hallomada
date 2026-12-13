import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormField } from '@/components/form-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { requireAuthClient } from '@/lib/backend';

type Pending = 'email' | 'google' | 'resend' | null;

const NETWORK_ERROR = 'Connexion impossible. Vérifiez votre réseau et réessayez.';

export function SignInForm() {
  const theme = useTheme();
  const router = useRouter();
  const authClient = requireAuthClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);

  async function signInWithEmail() {
    // The keyboard "submit" key bypasses the disabled button.
    if (pending !== null || !email.trim() || !password) return;
    setPending('email');
    setError(null);
    setNotice(null);
    setUnverified(false);
    try {
      const { error } = await authClient.signIn.email({ email: email.trim(), password });
      if (error) {
        const notVerified = error.code === 'EMAIL_NOT_VERIFIED';
        setUnverified(notVerified);
        setError(
          notVerified
            ? 'Confirmez votre adresse e-mail avant de vous connecter.'
            : error.status === 429
              ? 'Trop de tentatives. Réessayez dans quelques minutes.'
              : 'E-mail ou mot de passe incorrect.',
        );
      }
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setPending(null);
    }
  }

  async function resendVerification() {
    setPending('resend');
    try {
      const { error } = await authClient.sendVerificationEmail({ email: email.trim(), callbackURL: '/' });
      if (error) setError("Impossible d'envoyer l'e-mail. Réessayez.");
      else {
        setError(null);
        setNotice('E-mail de vérification renvoyé.');
        setUnverified(false);
      }
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setPending(null);
    }
  }

  async function signInWithGoogle() {
    setPending('google');
    setError(null);
    setNotice(null);
    try {
      // The Expo plugin opens the browser and turns "/" into a hallomada:// deep link.
      // errorCallbackURL brings a failed sign-in back to the app too; without it the
      // browser would stay on the server's error page.
      const { error } = await authClient.signIn.social({
        provider: 'google',
        callbackURL: '/',
        errorCallbackURL: '/',
      });
      if (error) {
        setError('Connexion Google impossible. Réessayez.');
      } else {
        // The plugin reports neither a cancelled nor a failed browser flow, so check
        // that a session actually came back.
        const { data } = await authClient.getSession();
        if (!data) setError('Connexion Google interrompue. Réessayez.');
      }
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setPending(null);
    }
  }

  return (
    <Card style={styles.form}>
      <FormField
        label="E-mail"
        placeholder="vous@exemple.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        value={email}
        onChangeText={setEmail}
      />
      <FormField
        label="Mot de passe"
        placeholder="••••••••"
        autoComplete="current-password"
        secureTextEntry
        textContentType="password"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={signInWithEmail}
      />
      <Pressable
        accessibilityRole="link"
        hitSlop={8}
        onPress={() => router.push('/auth/forgot-password')}
        style={styles.forgot}>
        <ThemedText type="linkPrimary">Mot de passe oublié ?</ThemedText>
      </Pressable>

      {error ? (
        <ThemedText type="small" themeColor="destructive">
          {error}
        </ThemedText>
      ) : null}
      {notice ? (
        <ThemedText type="small" themeColor="primaryText">
          {notice}
        </ThemedText>
      ) : null}
      {unverified ? (
        <Button
          label="Renvoyer l'e-mail de vérification"
          variant="outline"
          icon="mail-outline"
          loading={pending === 'resend'}
          disabled={pending !== null}
          onPress={resendVerification}
        />
      ) : null}

      <Button
        label="Se connecter"
        size="md"
        loading={pending === 'email'}
        disabled={pending !== null || !email || !password}
        onPress={signInWithEmail}
        primary
      />
      <View style={styles.divider}>
        <View style={[styles.line, { backgroundColor: theme.border }]} />
        <ThemedText type="caption" themeColor="textSecondary">
          ou
        </ThemedText>
        <View style={[styles.line, { backgroundColor: theme.border }]} />
      </View>
      <Button
        label="Continuer avec Google"
        variant="outline"
        icon="logo-google"
        size="md"
        loading={pending === 'google'}
        disabled={pending !== null}
        onPress={signInWithGoogle}
      />
      <View style={styles.register}>
        <ThemedText type="small" themeColor="textSecondary">
          Pas encore de compte ?
        </ThemedText>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/auth/register')}>
          <ThemedText type="linkPrimary">Créer un compte</ThemedText>
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.three },
  forgot: { alignSelf: 'flex-end', marginTop: -Spacing.one },
  divider: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
  register: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'baseline', gap: Spacing.one },
});
