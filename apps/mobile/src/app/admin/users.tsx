import { api } from '@convex/_generated/api';
import { useMutation, useQuery } from 'convex/react';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';

import { AdminGate } from '@/components/admin-gate';
import { Avatar } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { BottomSheet } from '@/components/bottom-sheet';
import { Button, IconButton } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { ListRow } from '@/components/list-row';
import { SearchBar } from '@/components/search-bar';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SkeletonList } from '@/components/skeleton';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useDebounced } from '@/hooks/use-debounced';
import { type AdminRole, type AdminUserType, longDate, roleLabels, userTypeLabels } from '@/lib/admin-labels';
import { errorMessage } from '@/lib/errors';

const PAGE_SIZE = 20;

type SearchField = 'name' | 'email';
type FilterKey = 'all' | 'admins' | 'members' | 'seekers' | 'providers' | 'banned';
type SortKey = 'newest' | 'oldest' | 'name' | 'email';

const searchFields: { value: SearchField; label: string }[] = [
  { value: 'name', label: 'Nom' },
  { value: 'email', label: 'E-mail' },
];

const filterOptions: { value: FilterKey; label: string }[] = [
  { value: 'all', label: 'Tous' },
  { value: 'admins', label: 'Admins' },
  { value: 'members', label: 'Membres' },
  { value: 'seekers', label: 'Chercheurs' },
  { value: 'providers', label: 'Prestataires' },
  { value: 'banned', label: 'Bannis' },
];

const filters = {
  all: undefined,
  admins: { field: 'role', value: 'admin' },
  members: { field: 'role', value: 'user' },
  seekers: { field: 'userType', value: 'seeker' },
  providers: { field: 'userType', value: 'provider' },
  banned: { field: 'banned', value: true },
} as const;

const sortOptions: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Plus récents' },
  { value: 'oldest', label: 'Plus anciens' },
  { value: 'name', label: 'Nom' },
  { value: 'email', label: 'E-mail' },
];

const sorts = {
  newest: { field: 'createdAt', direction: 'desc' },
  oldest: { field: 'createdAt', direction: 'asc' },
  name: { field: 'name', direction: 'asc' },
  email: { field: 'email', direction: 'asc' },
} as const;

type AdminUser = {
  id: string;
  name: string;
  email: string;
  createdAt: number;
  role: AdminRole;
  userType: AdminUserType | null;
  banned: boolean;
  city: string | null;
  slug: string | null;
  image: string | null;
};

export default function AdminUsersScreen() {
  return (
    <AdminGate>
      <Users />
    </AdminGate>
  );
}

function Users() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [field, setField] = useState<SearchField>('name');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sort, setSort] = useState<SortKey>('newest');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const term = useDebounced(search.trim());

  // Any change of search, filter or sort goes back to the first page.
  const queryKey = JSON.stringify({ term, field, filter, sort });
  const [paging, setPaging] = useState({ key: queryKey, page: 0 });
  const page = paging.key === queryKey ? paging.page : 0;
  const setPage = (next: number) => setPaging({ key: queryKey, page: next });

  const data = useQuery(api.auth.admin.listUsers, {
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
    search: term ? { value: term, field, operator: 'contains' } : undefined,
    filter: filters[filter],
    sort: sorts[sort],
  });
  const currentUser = useQuery(api.auth.auth.getCurrentUser);

  const pageCount = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const selected = data?.users.find((user) => user.id === selectedId) ?? null;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <IconButton icon="person-add-outline" label="Créer un compte" onPress={() => router.push('/admin/new-user')} />
          ),
        }}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SearchBar value={search} onChangeText={setSearch} placeholder="Rechercher un membre" />
        <Segmented options={searchFields} value={field} onChange={setField} />
        <Segmented options={filterOptions} value={filter} onChange={setFilter} scroll bleed />
        <Segmented options={sortOptions} value={sort} onChange={setSort} scroll bleed />

        {data === undefined ? (
          <SkeletonList count={6} gap={Spacing.two} />
        ) : data.users.length === 0 ? (
          <EmptyState icon="people-outline" title="Aucun membre trouvé" description="Modifiez la recherche ou les filtres." />
        ) : (
          <>
            <ThemedText type="caption" themeColor="textSecondary">
              {data.total.toLocaleString('fr-FR')} membre{data.total > 1 ? 's' : ''}
            </ThemedText>
            {data.users.map((user) => (
              <UserCard key={user.id} user={user} onPress={() => setSelectedId(user.id)} />
            ))}
            {pageCount > 1 ? (
              <View style={styles.pager}>
                <Button
                  label="Précédent"
                  icon="chevron-back"
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onPress={() => setPage(page - 1)}
                />
                <ThemedText type="small" themeColor="textSecondary">
                  Page {page + 1} / {pageCount}
                </ThemedText>
                <Button
                  label="Suivant"
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= pageCount}
                  onPress={() => setPage(page + 1)}
                />
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <BottomSheet visible={selected !== null} onClose={() => setSelectedId(null)} title={selected?.name ?? ''}>
        {selected ? (
          <UserActions
            user={selected}
            isSelf={currentUser?._id === selected.id}
            onOpenProfile={(slug) => {
              setSelectedId(null);
              router.push({ pathname: '/profiles/[slug]', params: { slug } });
            }}
          />
        ) : null}
      </BottomSheet>
    </ThemedView>
  );
}

function UserCard({ user, onPress }: { user: AdminUser; onPress: () => void }) {
  return (
    <Card onPress={onPress} style={styles.user} accessibilityLabel={`Actions pour ${user.name}`}>
      <Avatar uri={user.image} name={user.name} size={44} />
      <View style={styles.flex}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {user.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {user.email}
        </ThemedText>
        <View style={styles.badges}>
          {user.role === 'admin' ? <Badge label={roleLabels.admin} tone="primary" /> : null}
          {user.userType ? <Badge label={userTypeLabels[user.userType]} /> : null}
          {user.banned ? <Badge label="Banni" tone="danger" icon="ban-outline" /> : null}
        </View>
        <ThemedText type="caption" themeColor="textSecondary">
          Inscrit le {longDate(user.createdAt)}
          {user.city ? ` · ${user.city}` : ''}
        </ThemedText>
      </View>
    </Card>
  );
}

function UserActions({
  user,
  isSelf,
  onOpenProfile,
}: {
  user: AdminUser;
  isSelf: boolean;
  onOpenProfile: (slug: string) => void;
}) {
  const setRole = useMutation(api.auth.admin.setUserRole);
  const setType = useMutation(api.auth.admin.setUserType);
  const ban = useMutation(api.auth.admin.banUser);
  const unban = useMutation(api.auth.admin.unbanUser);
  const founder = useQuery(api.founders.getFounder, { userId: user.id });
  const grantFounder = useMutation(api.founders.grantFounder);
  const revokeFounder = useMutation(api.founders.revokeFounder);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      Alert.alert('Action impossible', errorMessage(error, 'L’action a échoué. Réessayez.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmBan = () =>
    Alert.alert(
      user.banned ? `Débannir ${user.name} ?` : `Bannir ${user.name} ?`,
      user.banned
        ? 'Le membre pourra de nouveau se connecter.'
        : 'Le membre sera déconnecté et ne pourra plus se connecter.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: user.banned ? 'Débannir' : 'Bannir',
          style: user.banned ? 'default' : 'destructive',
          onPress: () => void run(() => (user.banned ? unban({ userId: user.id }) : ban({ userId: user.id }))),
        },
      ],
    );

  const roles: { value: AdminRole; label: string }[] = [
    { value: 'user', label: roleLabels.user },
    { value: 'admin', label: roleLabels.admin },
  ];
  const types: { value: AdminUserType; label: string }[] = [
    { value: 'seeker', label: userTypeLabels.seeker },
    { value: 'provider', label: userTypeLabels.provider },
    { value: 'admin', label: userTypeLabels.admin },
  ];

  return (
    <View style={styles.actions}>
      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
        {user.email}
      </ThemedText>

      <View style={styles.actionGroup}>
        <ThemedText type="smallBold">Rôle</ThemedText>
        {isSelf ? (
          <ThemedText type="small" themeColor="textSecondary">
            Vous ne pouvez pas modifier votre propre rôle.
          </ThemedText>
        ) : (
          <Segmented
            options={roles}
            value={user.role}
            onChange={(role) => {
              if (!busy && role !== user.role) void run(() => setRole({ userId: user.id, role }));
            }}
          />
        )}
      </View>

      <View style={styles.actionGroup}>
        <ThemedText type="smallBold">Type de compte</ThemedText>
        <Segmented
          options={types}
          value={user.userType ?? undefined}
          onChange={(userType) => {
            if (!busy && userType && userType !== user.userType) void run(() => setType({ userId: user.id, userType }));
          }}
        />
      </View>

      {busy ? <ActivityIndicator /> : null}

      {user.slug ? (
        <ListRow icon="eye-outline" title="Voir le profil public" onPress={() => onOpenProfile(user.slug!)} />
      ) : null}
      <ListRow
        icon="ribbon-outline"
        title={founder ? 'Retirer le badge fondateur' : 'Donner le badge fondateur'}
        subtitle={
          founder === undefined
            ? undefined
            : founder
              ? `Membre fondateur${founder.number ? ` n° ${founder.number}` : ''}`
              : 'Ce membre n’a pas le badge'
        }
        onPress={
          founder === undefined || busy
            ? undefined
            : () => void run(() => (founder ? revokeFounder({ userId: user.id }) : grantFounder({ userId: user.id })))
        }
      />
      {isSelf ? null : (
        <ListRow
          icon={user.banned ? 'checkmark-circle-outline' : 'ban-outline'}
          title={user.banned ? 'Débannir' : 'Bannir'}
          destructive={!user.banned}
          onPress={busy ? undefined : confirmBan}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  scroll: { flex: 1, maxWidth: MaxContentWidth },
  content: { padding: Spacing.three, paddingBottom: Spacing.six, gap: Spacing.two },
  user: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  flex: { flex: 1, gap: 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one, marginVertical: 2 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.two },
  actions: { gap: Spacing.three },
  actionGroup: { gap: Spacing.two },
});
