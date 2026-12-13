/**
 * Single source for contact data shown on legal and support pages.
 * Verify the address receives mail before the public launch
 * (see docs/launch-checklist.md).
 */
export const SUPPORT_EMAIL = "contact@hallomada.de";

/**
 * Operator of Hallomada, shown in the Impressum (§ 5 DDG) and as the data
 * controller in the privacy policy. Hallomada is run by a private person
 * living in Germany.
 *
 * - `address` must be a postal address where official mail can be served:
 *   no PO box. A c/o address from an Impressum service is possible if it
 *   really forwards mail.
 * - The Impressum needs a second fast way to reach us next to the email:
 *   a phone number here, or a contact form (/contact only shows the email
 *   for now). An empty `phone` is hidden.
 *
 * Replace every "[…]" value before the public launch.
 */
export const LEGAL_OPERATOR: {
  name: string;
  address: string;
  phone: string;
} = {
  name: "[Prénom Nom]",
  address: "[Rue et numéro], [Code postal] [Ville], Deutschland",
  phone: "",
};

/** Replaces {operatorName}, {operatorAddress}, {supportEmail} in legal texts. */
export function fillLegalPlaceholders(text: string): string {
  return text
    .replaceAll("{operatorName}", LEGAL_OPERATOR.name)
    .replaceAll("{operatorAddress}", LEGAL_OPERATOR.address)
    .replaceAll("{supportEmail}", SUPPORT_EMAIL);
}
