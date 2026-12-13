/**
 * One plain address. Besides spaces and a second `@`, it refuses the
 * characters that add recipients or headers to a `mailto:` link
 * (`?`, `&`, `=`, `%`, `#`, `,`, `;`) and those that only appear in quoted
 * or display-name forms (`<`, `>`, `"`, `\`, `/`).
 */
const PLAIN_EMAIL = /^[^\s@?&=%#,;<>"\\/]+@[^\s@?&=%#,;<>"\\/]+\.[^\s@?&=%#,;<>"\\/]+$/;

export function isPlainEmail(value: string) {
  return PLAIN_EMAIL.test(value);
}

/**
 * `mailto:` link for a stored address, or null when it is not a plain
 * address. Addresses saved before the stricter check cannot prefill the
 * mail or add recipients.
 */
export function mailtoHref(email?: string | null) {
  const address = email?.trim();
  return address && isPlainEmail(address) ? `mailto:${address}` : null;
}
