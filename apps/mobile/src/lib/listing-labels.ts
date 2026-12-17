// French labels mirrored from apps/web/messages/fr/listing.json until the
// mobile app gets shared i18n.
import type { ListingRentalKind } from '@hallomada/shared/listing-options';

export const propertyTypes = {
  room: 'Chambre',
  apartment: 'Appartement',
  house: 'Maison',
  studio: 'Studio',
  shared: 'Colocation',
} as const;

const listingModes = { rent: 'À louer', sale: 'À vendre' } as const;

export type PropertyType = keyof typeof propertyTypes;
export type ListingMode = keyof typeof listingModes;

export function propertyTypeLabel(type: PropertyType) {
  return propertyTypes[type] ?? type;
}

export function listingModeLabel(mode: ListingMode) {
  return listingModes[mode] ?? mode;
}

const euro = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

export function formatEuro(amount: number) {
  return euro.format(amount);
}

/** "850 € /mois" for rentals, "250 000 €" for sales. */
export function priceLabel(price: number, mode: ListingMode) {
  return mode === 'rent' ? `${euro.format(price)} /mois` : euro.format(price);
}

export function placeLabel(listing: { city: string; neighborhood?: string }) {
  return [listing.neighborhood, listing.city].filter(Boolean).join(', ');
}

export function areaLabel(area: number) {
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(area)} m²`;
}

export const rentalKinds = {
  regular: {
    title: 'Location classique',
    text: 'Vous louez le logement en tant que propriétaire ou gestionnaire.',
  },
  successor: {
    title: 'Reprise de bail (Nachmieter)',
    text: "Vous quittez votre logement et cherchez quelqu'un pour reprendre votre bail.",
  },
  sublet: {
    title: 'Sous-location temporaire (Zwischenmiete)',
    text: 'Vous sous-louez votre logement pendant votre absence.',
  },
} as const satisfies Record<ListingRentalKind, { title: string; text: string }>;

/** Short names for the list filter. */
export const rentalKindFilterLabels = {
  regular: 'Location classique',
  successor: 'Nachmieter',
  sublet: 'Sous-location',
} as const satisfies Record<ListingRentalKind, string>;

export const landlordConsentLabels = {
  successor:
    "J'ai l'accord de mon propriétaire pour chercher un Nachmieter. Le propriétaire reste libre d'accepter ou non le candidat.",
  sublet: "J'ai l'autorisation de mon propriétaire pour sous-louer (Untervermietungserlaubnis).",
} as const;

export const rentalKindNotices = {
  successor: 'Le propriétaire doit valider le nouveau locataire.',
  sublet: 'Location temporaire : vérifiez les dates avant de postuler.',
} as const;

type RentalListing = {
  listingMode: ListingMode;
  rentalKind?: ListingRentalKind;
  availableFrom?: number;
  availableUntil?: number;
};

/** A lease takeover or a sublet: the rentals that get a badge and a notice. */
export function specialRentalKind(listing: RentalListing) {
  if (listing.listingMode !== 'rent') return null;
  return listing.rentalKind === 'successor' || listing.rentalKind === 'sublet' ? listing.rentalKind : null;
}

const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' });

/** "Reprise de bail (Nachmieter)", "Sous-location · du 01/03 au 31/05"... */
export function rentalKindBadgeLabel(listing: RentalListing, now: number) {
  const kind = specialRentalKind(listing);
  if (kind === 'successor') return 'Reprise de bail (Nachmieter)';
  if (kind !== 'sublet') return null;
  if (listing.availableUntil === undefined) return 'Sous-location';
  const until = dayMonth.format(listing.availableUntil);
  if (listing.availableFrom !== undefined && listing.availableFrom > now) {
    return `Sous-location · du ${dayMonth.format(listing.availableFrom)} au ${until}`;
  }
  return `Sous-location · jusqu'au ${until}`;
}

/** Local calendar day as YYYY-MM-DD, the format of the form's date fields. */
export function formatLocalCalendarDate(timestamp: number) {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Midnight local time of a YYYY-MM-DD day, as the web form stores it. */
export function parseLocalCalendarDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).getTime();
}
