import { api } from '@convex/_generated/api';
import type { Doc } from '@convex/_generated/dataModel';
import { usePaginatedQuery } from 'convex/react';

import { AdminGate } from '@/components/admin-gate';
import { ListRow } from '@/components/list-row';
import { PaginatedList } from '@/components/paginated-list';
import { auditActions, longDate, roleLabels, userTypeLabels } from '@/lib/admin-labels';
import { timeAgo } from '@/lib/time';

const PAGE_SIZE = 30;

export default function AuditScreen() {
  return (
    <AdminGate>
      <AuditLog />
    </AdminGate>
  );
}

function AuditLog() {
  const { results, status, loadMore } = usePaginatedQuery(api.adminAudit.list, {}, { initialNumItems: PAGE_SIZE });
  return (
    <PaginatedList
      results={results}
      status={status}
      loadMore={loadMore}
      pageSize={PAGE_SIZE}
      empty={{
        icon: 'receipt-outline',
        title: 'Aucune action enregistrée',
        description: 'Les actions des administrateurs sur les comptes apparaîtront ici.',
      }}
      renderItem={(event) => <AuditRow event={event} />}
    />
  );
}

function AuditRow({ event }: { event: Doc<'adminAuditEvents'> }) {
  const action = auditActions[event.action];
  const change = event.metadata?.role
    ? ` → ${roleLabels[event.metadata.role]}`
    : event.metadata?.userType
      ? ` → ${userTypeLabels[event.metadata.userType]}`
      : '';
  return (
    <ListRow
      icon={action.icon}
      title={`${action.label}${change}`}
      subtitle={`${event.targetLabel ?? event.targetId} · par ${event.administratorLabel ?? event.administratorId}`}
      meta={`${longDate(event.occurredAt)} · ${timeAgo(event.occurredAt)}`}
    />
  );
}
