import type { RejectionReason } from '@convex/publicationModerationValues';

// Mirrored from apps/web/messages/fr/notifications.json (rejection.reasons).
export const rejectionReasonLabels: Record<RejectionReason, string> = {
  incomplete: 'Informations manquantes ou insuffisantes',
  misleading: 'Contenu trompeur ou inexact',
  discriminatory: 'Contenu discriminatoire',
  prohibited: 'Contenu illégal ou interdit par les conditions d’utilisation',
  spam: 'Doublon ou spam',
  off_topic: 'Hors sujet pour Hallomada',
  other: 'Autre motif',
};
