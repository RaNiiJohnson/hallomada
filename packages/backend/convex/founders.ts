import { v } from "convex/values";
import { query } from "./_generated/server";

/**
 * The "Membre fondateur" badge has been retired: it is no longer granted,
 * computed or shown anywhere. Its rows still sit in the `founders` and
 * `founderProgram` tables until they are dropped (see schema.ts).
 *
 * `getFounder` stays as a stub so web pages and app builds made before the
 * removal keep working while they are still open or installed. Remove this
 * file together with the two tables.
 */
export const getFounder = query({
  args: { userId: v.string() },
  returns: v.null(),
  handler: async () => null,
});
