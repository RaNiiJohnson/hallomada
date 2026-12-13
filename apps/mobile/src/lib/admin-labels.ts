import type { IconName } from '@/components/icon';

export type AdminRole = 'user' | 'admin';
export type AdminUserType = 'seeker' | 'provider' | 'admin';

export const roleLabels: Record<AdminRole, string> = { user: 'Membre', admin: 'Administrateur' };

export const userTypeLabels: Record<AdminUserType, string> = {
  seeker: 'Chercheur',
  provider: 'Prestataire',
  admin: 'Admin',
};

export const publicationTypeLabels = { job: 'Offre d’emploi', listing: 'Annonce', provider: 'Prestataire' } as const;

export const reportReasonLabels = {
  spam: 'Spam',
  fraud: 'Arnaque',
  harassment: 'Harcèlement',
  hate: 'Haine',
  dangerous: 'Contenu dangereux',
  misinformation: 'Désinformation',
  other: 'Autre',
} as const;

export const reportTargetLabels = {
  post: 'Publication',
  job: 'Offre d’emploi',
  listing: 'Annonce',
  community: 'Communauté',
  provider: 'Prestataire',
} as const;

export const auditActions: Record<
  'user_created' | 'user_banned' | 'user_unbanned' | 'user_role_changed' | 'user_type_changed',
  { label: string; icon: IconName }
> = {
  user_created: { label: 'Compte créé', icon: 'person-add-outline' },
  user_banned: { label: 'Membre banni', icon: 'ban-outline' },
  user_unbanned: { label: 'Membre débanni', icon: 'checkmark-circle-outline' },
  user_role_changed: { label: 'Rôle modifié', icon: 'shield-outline' },
  user_type_changed: { label: 'Type modifié', icon: 'swap-horizontal-outline' },
};

/** "10 décembre 2026" */
export function longDate(timestamp: number) {
  return new Date(timestamp).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
