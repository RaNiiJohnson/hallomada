/**
 * Some links carry their own credential: `/dossier/<token>` opens a tenant's
 * rental dossier for whoever has the link. Analytics tools store full URLs, so
 * every URL they receive goes through here first.
 */
const DOSSIER_TOKEN = /(\/dossier\/)[^/?#\s"']+/g;
const TOKEN_PARAM = /([?&](?:t|token)=)[^&#\s"']+/g;

export function redactSensitiveUrl(value: string): string {
  return value.replace(DOSSIER_TOKEN, "$1[token]").replace(TOKEN_PARAM, "$1[token]");
}

/** Redacts every string inside an event payload (URLs, referrers, stack frames). */
export function redactSensitiveValues<T>(value: T, depth = 0): T {
  if (typeof value === "string") return redactSensitiveUrl(value) as T;
  if (depth > 6 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveValues(item, depth + 1)) as T;
  }
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    result[key] = redactSensitiveValues(item, depth + 1);
  }
  return result as T;
}
