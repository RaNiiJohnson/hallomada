import type { ReactElement } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { EmptyState } from './empty-state';
import { SkeletonItem, SkeletonList, type SkeletonVariant } from './skeleton';
import type { IconName } from './icon';
import { ThemedView } from './themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

type Status = 'LoadingFirstPage' | 'CanLoadMore' | 'LoadingMore' | 'Exhausted';

/** FlatList wired to a Convex usePaginatedQuery result. */
export function PaginatedList<Item extends { _id: string }>({
  results,
  status,
  loadMore,
  pageSize,
  renderItem,
  empty,
  header,
  inverted,
  skeleton = 'row',
}: {
  results: Item[];
  status: Status;
  loadMore: (count: number) => void;
  pageSize: number;
  renderItem: (item: Item) => ReactElement | null;
  empty: string | { title: string; description?: string; icon?: IconName };
  header?: ReactElement;
  inverted?: boolean;
  /** Shape of the placeholders shown while the list loads. */
  skeleton?: SkeletonVariant;
}) {
  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={results}
        inverted={inverted}
        keyExtractor={(item) => item._id}
        renderItem={({ item }) => renderItem(item)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        ListEmptyComponent={
          status === 'LoadingFirstPage' ? (
            <SkeletonList variant={skeleton} count={5} gap={Spacing.two} />
          ) : (
            <EmptyState {...(typeof empty === 'string' ? { title: empty } : empty)} />
          )
        }
        ListFooterComponent={
          status === 'LoadingMore' ? <SkeletonItem variant={skeleton} /> : undefined
        }
        onEndReached={() => {
          if (status === 'CanLoadMore') loadMore(pageSize);
        }}
        onEndReachedThreshold={0.5}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: {
    padding: Spacing.three,
    gap: Spacing.two,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});
