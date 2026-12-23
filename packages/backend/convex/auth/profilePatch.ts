import {
  effectiveProfileBadges,
  isProfileBadge,
  normalizeProfileBadges,
  normalizeProfileContact,
  PROFILE_CONTACT_FIELDS,
  type ProfileBadge,
  type ProfileContactField,
} from "@hallomada/shared/profile-badges";
import { throwValidationError } from "../utils/errors";

type EditableUserPatch = {
  badges?: string[] | null;
  isServiceProvider?: boolean | null;
} & Partial<Record<ProfileContactField, string | null>>;

/**
 * Validates badges and contact links, normalizes them, and keeps the legacy
 * `isServiceProvider` flag in step with the "service_provider" badge in both
 * directions (older mobile builds still send only `isServiceProvider`).
 */
export function normalizeProfilePatch<T extends EditableUserPatch>(
  patch: T,
  current: { badges?: string[] | null; isServiceProvider?: boolean | null },
): T & EditableUserPatch {
  const next: T & EditableUserPatch = { ...patch };

  if (patch.badges != null) {
    const raw = patch.badges;
    const unknown = raw.find((badge) => !isProfileBadge(badge));
    if (unknown !== undefined) throwValidationError(`Unknown badge: ${unknown}`);
    const badges = normalizeProfileBadges(raw);
    next.badges = badges;
    next.isServiceProvider = badges.includes("service_provider");
  } else if (patch.isServiceProvider != null) {
    const others: ProfileBadge[] = effectiveProfileBadges(current).filter(
      (badge) => badge !== "service_provider",
    );
    next.badges = normalizeProfileBadges(
      patch.isServiceProvider ? ["service_provider", ...others] : others,
    );
  }

  for (const field of PROFILE_CONTACT_FIELDS) {
    const raw = patch[field];
    if (raw == null) continue;
    const normalized = normalizeProfileContact(field, raw);
    if (normalized === null) throwValidationError(`Invalid ${field}`);
    next[field] = normalized === "" ? null : normalized;
  }

  return next;
}
