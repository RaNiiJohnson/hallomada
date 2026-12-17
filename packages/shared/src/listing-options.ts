/**
 * Listing kinds shared by the server-side validation, the web form and the
 * mobile form. Keep the rules here so the three never drift apart.
 */

export const LISTING_RENTAL_KINDS = ["regular", "successor", "sublet"] as const;
export type ListingRentalKind = (typeof LISTING_RENTAL_KINDS)[number];

/** A room or a shared flat: the lighter form (no whole-home details required). */
const ROOM_PROPERTY_TYPES = new Set(["room", "shared"]);

export function isRoomPropertyType(propertyType: string) {
  return ROOM_PROPERTY_TYPES.has(propertyType);
}

/** Taking over a lease or subletting both need the landlord's agreement. */
export function needsLandlordConsent(rentalKind: ListingRentalKind | undefined) {
  return rentalKind === "successor" || rentalKind === "sublet";
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * `availableUntil` is a calendar day: the sublet stays available through that
 * whole day, so it ends one day after the stored timestamp.
 */
export function hasSubletEnded(availableUntil: number, now: number) {
  return availableUntil + DAY_MS <= now;
}

/** An `availableUntil` at or before this cutoff belongs to a sublet that has ended. */
export function endedSubletCutoff(now: number) {
  return now - DAY_MS;
}
