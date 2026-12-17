import { MAX_LISTING_ROOMS } from "@hallomada/shared/listing-limits";
import {
  hasSubletEnded,
  isRoomPropertyType,
  needsLandlordConsent,
  type ListingRentalKind,
} from "@hallomada/shared/listing-options";
import { v } from "convex/values";
import { throwValidationError } from "../utils/errors";

export const rentalKindValidator = v.union(
  v.literal("regular"),
  v.literal("successor"),
  v.literal("sublet"),
);

/** The fields that decide which other listing fields apply. */
export type ListingShape = {
  propertyType: string;
  listingMode: "rent" | "sale";
  rentalKind?: ListingRentalKind;
  availableFrom?: number;
  availableUntil?: number;
  landlordConsent?: boolean;
  flatmates?: number;
  bedrooms?: number;
  bathrooms?: number;
  floor?: number;
};

const CONDITIONAL_FIELDS = [
  "rentalKind",
  "availableUntil",
  "landlordConsent",
  "flatmates",
] as const;
type ConditionalField = (typeof CONDITIONAL_FIELDS)[number];

function appliesTo(field: ConditionalField, listing: ListingShape) {
  const isRent = listing.listingMode === "rent";
  const rentalKind = isRent ? (listing.rentalKind ?? "regular") : undefined;
  switch (field) {
    case "rentalKind":
      return isRent;
    case "availableUntil":
      return rentalKind === "sublet";
    case "landlordConsent":
      return needsLandlordConsent(rentalKind);
    case "flatmates":
      return isRoomPropertyType(listing.propertyType);
  }
}

/**
 * Rejects a conditional field the caller sent that does not apply to the
 * listing as it will be saved (a sale with a rental kind, an end date on a
 * regular rental...). Fields left over from before a change of kind or mode
 * are cleared instead: the returned object sets them to undefined.
 */
export function clearInapplicableFields(
  next: ListingShape,
  sent: Partial<Record<ConditionalField, unknown>>,
) {
  const cleared: Partial<Record<ConditionalField, undefined>> = {};
  for (const field of CONDITIONAL_FIELDS) {
    if (appliesTo(field, next)) continue;
    if (sent[field] !== undefined && sent[field] !== null) {
      throwValidationError(`${field} does not apply to this listing`);
    }
    if (next[field] !== undefined) cleared[field] = undefined;
  }
  return cleared;
}

/** Required fields and cross-field rules, checked on the listing as saved. */
export function assertListingShape(listing: ListingShape) {
  if (listing.listingMode === "rent") {
    const rentalKind = listing.rentalKind ?? "regular";
    if (rentalKind === "sublet") {
      if (listing.availableUntil === undefined) {
        throwValidationError("A sublet needs an end date");
      }
      if (
        listing.availableFrom !== undefined &&
        listing.availableUntil <= listing.availableFrom
      ) {
        throwValidationError("The end date must be after the availability date");
      }
    }
    if (needsLandlordConsent(rentalKind) && listing.landlordConsent !== true) {
      throwValidationError("The landlord's agreement is required");
    }
  }

  if (
    !isRoomPropertyType(listing.propertyType) &&
    (listing.bedrooms === undefined ||
      listing.bathrooms === undefined ||
      listing.floor === undefined)
  ) {
    throwValidationError("Bedrooms, bathrooms and floor are required for this property type");
  }

  if (
    listing.flatmates !== undefined &&
    !(
      Number.isInteger(listing.flatmates) &&
      listing.flatmates >= 0 &&
      listing.flatmates <= MAX_LISTING_ROOMS
    )
  ) {
    throwValidationError("Flatmates must be a whole number");
  }
}

/** A sublet whose end date has passed cannot be saved or put back online as is. */
export function isEndedSublet(listing: {
  listingMode?: "rent" | "sale";
  rentalKind?: ListingRentalKind;
  availableUntil?: number;
}) {
  return (
    listing.listingMode !== "sale" &&
    listing.rentalKind === "sublet" &&
    listing.availableUntil !== undefined &&
    hasSubletEnded(listing.availableUntil, Date.now())
  );
}

export function assertSubletNotEnded(listing: Parameters<typeof isEndedSublet>[0]) {
  if (isEndedSublet(listing)) {
    throwValidationError("The end date has already passed");
  }
}
