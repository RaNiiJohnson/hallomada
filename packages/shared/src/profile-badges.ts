/**
 * Profile badges a member ticks on their own profile ("Mon employeur
 * recrute"…), and the profile contact links. Shared by the Convex validation,
 * the web profile form and the mobile profile form so they never drift apart.
 * Badges are self-declared: no moderation, no expiry.
 */

import {
  normalizePhoneNumber,
  normalizeSocialLink,
  normalizeWebsite,
} from "./providers";

export const PROFILE_BADGES = [
  "service_provider",
  "employer_hiring",
  "family_hiring",
  "apartment_available",
] as const;
export type ProfileBadge = (typeof PROFILE_BADGES)[number];

export function isProfileBadge(value: unknown): value is ProfileBadge {
  return (PROFILE_BADGES as readonly unknown[]).includes(value);
}

/** Known badges only, without duplicates, in display order. */
export function normalizeProfileBadges(
  values: readonly string[] | null | undefined,
): ProfileBadge[] {
  const chosen = new Set(values ?? []);
  return PROFILE_BADGES.filter((badge) => chosen.has(badge));
}

/**
 * The badges a member shows. Members who ticked "Prestataire de services"
 * before badges existed only have `isServiceProvider`: they keep the badge.
 */
export function effectiveProfileBadges(user: {
  badges?: readonly string[] | null;
  isServiceProvider?: boolean | null;
}): ProfileBadge[] {
  if (user.badges != null) return normalizeProfileBadges(user.badges);
  return user.isServiceProvider ? ["service_provider"] : [];
}

export const PROFILE_CONTACT_FIELDS = [
  "contactWhatsapp",
  "contactFacebook",
  "contactInstagram",
  "contactLinkedin",
  // Any other link (X, TikTok, a personal site…).
  "contactOther",
] as const;
export type ProfileContactField = (typeof PROFILE_CONTACT_FIELDS)[number];

export const MAX_PROFILE_CONTACT_LENGTH = 300;

/**
 * Normalizes what the member typed: E.164 for WhatsApp, an https profile URL
 * for the social networks, any https URL for the other link. "" stays "" (the field is cleared). Returns null
 * when the value is not valid.
 */
export function normalizeProfileContact(
  field: ProfileContactField,
  raw: string,
): string | null {
  const value = raw.trim();
  if (!value) return "";
  if (value.length > MAX_PROFILE_CONTACT_LENGTH) return null;
  switch (field) {
    case "contactWhatsapp":
      return normalizePhoneNumber(value);
    case "contactFacebook":
      return normalizeSocialLink("facebook", value);
    case "contactInstagram":
      return normalizeSocialLink("instagram", value);
    case "contactLinkedin":
      return normalizeSocialLink("linkedin", value);
    case "contactOther":
      return normalizeWebsite(value);
  }
}
