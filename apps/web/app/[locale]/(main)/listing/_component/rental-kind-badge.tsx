"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ListingRentalKind } from "@hallomada/shared/listing-options";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

type RentalKindListing = {
  listingMode: "rent" | "sale";
  rentalKind?: ListingRentalKind;
  availableFrom?: number;
  availableUntil?: number;
};

/** The rental kind of a listing that is not a regular rental, else null. */
export function specialRentalKind(listing: RentalKindListing) {
  if (listing.listingMode !== "rent") return null;
  if (listing.rentalKind === "successor" || listing.rentalKind === "sublet") {
    return listing.rentalKind;
  }
  return null;
}

/** "Nachmieter" or "Sous-location · du 01/02 au 31/03"; nothing for a regular rental. */
export function RentalKindBadge({
  listing,
  className,
}: {
  listing: RentalKindListing;
  className?: string;
}) {
  const t = useTranslations("listing");
  const locale = useLocale();
  const [now] = useState(() => Date.now());
  const kind = specialRentalKind(listing);
  if (!kind) return null;

  let label = t("details.rentalKinds.successor");
  if (kind === "sublet") {
    const day = new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "2-digit",
    });
    const until = listing.availableUntil;
    const from = listing.availableFrom;
    if (until === undefined) {
      label = t("details.rentalKinds.sublet");
    } else if (from !== undefined && from > now) {
      label = t("details.subletRange", {
        from: day.format(from),
        until: day.format(until),
      });
    } else {
      label = t("details.subletUntil", { until: day.format(until) });
    }
  }

  return (
    <Badge
      className={cn(
        "border-transparent bg-sky-600 text-white hover:bg-sky-600",
        className,
      )}
    >
      {label}
    </Badge>
  );
}
