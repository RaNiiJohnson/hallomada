import { Alert } from 'react-native';

import { requireAuthClient } from './backend';

/**
 * Sends a new verification e-mail to the signed-in user. Its link calls back to
 * the app (the Expo plugin turns "/" into a hallomada:// link).
 */
export async function resendVerificationEmail() {
  const authClient = requireAuthClient();
  const { data } = await authClient.getSession();
  const email = data?.user.email;
  if (!email) return;
  const { error } = await authClient.sendVerificationEmail({ email, callbackURL: '/' });
  if (error) {
    Alert.alert('Envoi impossible', "Impossible d'envoyer l'e-mail. Réessayez plus tard.");
  } else {
    Alert.alert(
      'E-mail envoyé',
      `Un lien de vérification a été envoyé à ${email}. Pensez à vérifier votre dossier spam.`,
    );
  }
}
