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

/** Same address as SUPPORT_EMAIL in apps/web/src/lib/site-config.ts. */
export const SUPPORT_EMAIL = 'contact@hallomada.de';
