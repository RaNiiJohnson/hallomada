import { v } from "convex/values";
import { internal } from "./_generated/api";
import { query } from "./_generated/server";
import { migrations } from "./aggregates";

/**
 * The "Membre fondateur" badge has been retired: it is no longer granted,
 * computed or shown anywhere. Its rows still sit in the `founders` and
 * `founderProgram` tables until they are cleared and dropped (see schema.ts).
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

// ---- migration: clear the retired founder data ----
// Deletes every row of `founders` and `founderProgram`, in batches. The rows
// cannot be restored afterwards. Check one batch first, then run it:
//   npx convex run founders:runClearFounderData '{"dryRun": true}'
//   npx convex run founders:runClearFounderData
// Add `--prod` to run it on production.

export const clearFounders = migrations.define({
  table: "founders",
  migrateOne: async (ctx, doc) => {
    await ctx.db.delete(doc._id);
  },
});

export const clearFounderProgram = migrations.define({
  table: "founderProgram",
  migrateOne: async (ctx, doc) => {
    await ctx.db.delete(doc._id);
  },
});

export const runClearFounderData = migrations.runner([
  internal.founders.clearFounders,
  internal.founders.clearFounderProgram,
]);
