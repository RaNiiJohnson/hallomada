import * as z from "zod";

import type { ListingListDetails } from "@/lib/convexTypes";
import {
  MAX_LISTING_AMOUNT,
  MAX_LISTING_AREA,
  MAX_LISTING_FLOOR,
  MAX_LISTING_ROOMS,
  MIN_LISTING_FLOOR,
} from "@hallomada/shared/listing-limits";
import {
  isRoomPropertyType,
  LISTING_RENTAL_KINDS,
  needsLandlordConsent,
} from "@hallomada/shared/listing-options";

export const listingTypeValues = [
  "room",
  "apartment",
  "house",
  "studio",
  "shared",
] as const;

export const listingModeValues = ["rent", "sale"] as const;

export const rentalKindValues = LISTING_RENTAL_KINDS;

type Translate = (key: string) => string;

export function createListingFormSchema(t: Translate) {
  return z
    .object({
      title: z.string().min(1, t("form.validation.titleReq")),
      propertyType: z.enum(listingTypeValues),
      listingMode: z.enum(listingModeValues),
      location: z.object({ lat: z.number(), lng: z.number() }).optional(),
      showMap: z.boolean(),
      city: z.string().min(1, t("form.validation.cityReq")),
      neighborhood: z.string().trim().max(80).optional(),
      price: z.string().min(1, t("form.validation.priceReq")),
      charges: z.string().optional(),
      deposit: z.string().optional(),
      area: z.string().min(1, t("form.validation.areaReq")),
      // Required for apartments, houses and studios (checked below).
      bathrooms: z.string(),
      bedrooms: z.string(),
      floor: z.string(),
      flatmates: z.string(),
      pets: z.boolean(),
      description: z.string().min(10, t("form.validation.descMin")),
      extras: z.array(z.string()).optional(),
      availableFrom: z.string(),
      // Rentals only. No default on a new listing: the owner has to choose.
      rentalKind: z.enum(rentalKindValues).optional(),
      availableUntil: z.string(),
      landlordConsent: z.boolean(),
      // Rentals: ask candidates for a dossier, or contact only. No default on
      // a new listing: the owner has to choose.
      rentalContact: z.enum(["dossier", "contact"]).optional(),
      contactEmail: z
        .string()
        .trim()
        .email(t("form.validation.emailInvalid"))
        .or(z.literal("")),
      contactPhone: z
        .string()
        .trim()
        .regex(/^\+?[0-9 ()-]{6,30}$/, t("form.validation.phoneInvalid"))
        .or(z.literal("")),
    })
    .superRefine((values, ctx) => {
      if (values.listingMode === "rent" && !values.availableFrom) {
        ctx.addIssue({
          code: "custom",
          message: t("form.validation.availableFromReq"),
          path: ["availableFrom"],
        });
      }
      if (values.listingMode === "rent") {
        if (!values.rentalKind) {
          ctx.addIssue({
            code: "custom",
            message: t("form.validation.rentalKindReq"),
            path: ["rentalKind"],
          });
        }
        if (values.rentalKind === "sublet") {
          const issue = subletEndIssue(values.availableFrom, values.availableUntil);
          if (issue) {
            ctx.addIssue({
              code: "custom",
              message: t(`form.validation.${issue}`),
              path: ["availableUntil"],
            });
          }
        }
        if (needsLandlordConsent(values.rentalKind) && !values.landlordConsent) {
          ctx.addIssue({
            code: "custom",
            message: t("form.validation.landlordConsentReq"),
            path: ["landlordConsent"],
          });
        }
      }
      if (!isRoomPropertyType(values.propertyType)) {
        for (const path of ["bedrooms", "bathrooms", "floor"] as const) {
          if (!values[path].trim()) {
            ctx.addIssue({
              code: "custom",
              message: t(`form.validation.${path}Req`),
              path: [path],
            });
          }
        }
      }
      if (values.listingMode === "rent" && !values.rentalContact) {
        ctx.addIssue({
          code: "custom",
          message: t("form.validation.rentalContactReq"),
          path: ["rentalContact"],
        });
      }
      const checks: Array<[string, string | undefined, number, number, boolean]> = [
        ["price", values.price, 0, MAX_LISTING_AMOUNT, false],
        ["charges", values.charges, 0, MAX_LISTING_AMOUNT, false],
        ["deposit", values.deposit, 0, MAX_LISTING_AMOUNT, false],
        ["area", values.area, 0.1, MAX_LISTING_AREA, false],
        ["bedrooms", values.bedrooms, 0, MAX_LISTING_ROOMS, true],
        ["bathrooms", values.bathrooms, 0, MAX_LISTING_ROOMS, true],
        ["floor", values.floor, MIN_LISTING_FLOOR, MAX_LISTING_FLOOR, true],
        ["flatmates", values.flatmates, 0, MAX_LISTING_ROOMS, true],
      ];
      for (const [path, raw, min, max, integer] of checks) {
        if (!raw?.trim()) continue;
        const value = Number(raw);
        if (
          !Number.isFinite(value) ||
          value < min ||
          value > max ||
          (integer && !Number.isInteger(value))
        ) {
          ctx.addIssue({
            code: "custom",
            message: t("form.validation.numberInvalid"),
            path: [path],
          });
        }
      }
      if (!values.contactEmail && !values.contactPhone) {
        for (const path of ["contactEmail", "contactPhone"]) {
          ctx.addIssue({
            code: "custom",
            message: t("form.validation.contactReq"),
            path: [path],
          });
        }
      }
    });
}

export type ListingFormValues = z.infer<
  ReturnType<typeof createListingFormSchema>
>;

/** Optional inputs that live in the collapsed "more details" section. */
export const optionalListingFields = [
  "neighborhood",
  "charges",
  "deposit",
  "pets",
  "extras",
] as const satisfies ReadonlyArray<keyof ListingFormValues>;

/** Whole-home details: required, except for a room or a shared flat. */
export const homeDetailFields = [
  "bedrooms",
  "bathrooms",
  "floor",
] as const satisfies ReadonlyArray<keyof ListingFormValues>;

/** Checks a sublet's last day against its first day and today. */
function subletEndIssue(availableFrom: string, availableUntil: string) {
  if (!availableUntil) return "availableUntilReq";
  if (availableFrom && availableUntil <= availableFrom) {
    return "availableUntilAfter";
  }
  // Calendar dates in YYYY-MM-DD order compare as strings.
  if (availableUntil < formatLocalCalendarDate(Date.now())) {
    return "availableUntilPast";
  }
  return null;
}

export function formatLocalCalendarDate(timestamp: number) {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalCalendarDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function listingFormDefaults(
  listing?: ListingListDetails,
): ListingFormValues {
  return {
    title: listing?.title ?? "",
    propertyType: listing?.propertyType ?? "apartment",
    listingMode: listing?.listingMode ?? "rent",
    location: undefined,
    showMap: false,
    city: listing?.city ?? "",
    neighborhood: listing?.neighborhood ?? "",
    price: listing ? String(listing.price) : "",
    charges: listing?.charges !== undefined ? String(listing.charges) : "",
    deposit: listing?.deposit !== undefined ? String(listing.deposit) : "",
    area: listing ? String(listing.area) : "",
    bathrooms: optionalNumberText(listing?.bathrooms),
    bedrooms: optionalNumberText(listing?.bedrooms),
    floor: optionalNumberText(listing?.floor),
    flatmates: optionalNumberText(listing?.flatmates),
    pets: listing?.pets ?? false,
    description: listing?.description ?? "",
    extras: listing?.extras ?? [],
    availableFrom: listing?.availableFrom
      ? formatLocalCalendarDate(listing.availableFrom)
      : "",
    // Rentals saved before rental kinds existed are regular rentals.
    rentalKind:
      listing?.listingMode === "rent"
        ? (listing.rentalKind ?? "regular")
        : undefined,
    availableUntil: listing?.availableUntil
      ? formatLocalCalendarDate(listing.availableUntil)
      : "",
    landlordConsent: listing?.landlordConsent ?? false,
    rentalContact: listing
      ? listing.acceptsRentalFile
        ? "dossier"
        : "contact"
      : undefined,
    contactEmail: listing?.contact?.email ?? "",
    contactPhone: listing?.contact?.phone ?? "",
  };
}

function optionalNumberText(value: number | undefined) {
  return value === undefined ? "" : String(value);
}
