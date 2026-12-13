import { api } from '@convex/_generated/api';
import { useConvexAuth, useQuery } from 'convex/react';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from './empty-state';
import { SkeletonList } from './skeleton';
import { ThemedView } from './themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

/**
 * Renders `children` only for a signed-in administrator, so the admin
 * queries inside never run (and throw) for anyone else.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const { isLoading } = useConvexAuth();
  const user = useQuery(api.auth.auth.getCurrentUser, isLoading ? 'skip' : {});

  if (isLoading || user === undefined) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.content}>
          <SkeletonList count={4} />
        </View>
      </ThemedView>
    );
  }
  if (user?.role !== 'admin') {
    return (
      <ThemedView style={styles.container}>
        <EmptyState
          icon="lock-closed-outline"
          title="Accès réservé"
          description="Cet espace est réservé aux administrateurs."
        />
      </ThemedView>
    );
  }
  // The server also refuses admin calls until the e-mail is verified.
  if (!user.emailVerified) {
    return (
      <ThemedView style={styles.container}>
        <EmptyState
          icon="mail-unread-outline"
          title="E-mail non vérifié"
          description="Vérifiez votre adresse e-mail pour accéder à l’espace admin."
        />
      </ThemedView>
    );
  }
  return children;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
});
