import { v } from "convex/values";
import { internal } from "../_generated/api";
import { internalMutation } from "../_generated/server";
import { runCascadeDelete } from "../cascadeDeletes";
import { authAction } from "../functions";
import { r2 } from "../integrations/r2";
import { authComponent, createAuth } from "./auth";
import { assertAnotherAdministratorRemains } from "./lastAdministrator";

/** Reporter id kept on reports filed by a member who deleted their account. */
export const DELETED_REPORTER_ID = "deleted-user";

const REPORT_BATCH = 200;
/**
 * Each cascade pass removes at most 1000 children per relationship. Members
 * with more rows than that need several passes; this bounds the loop so a
 * stuck deletion fails loudly instead of running until the action times out.
 */
const MAX_CASCADE_PASSES = 25;

/** Profile files are stored under these R2 prefixes, one per user field. */
const PROFILE_FILE_PREFIXES = {
  image: "profile/",
  coverImage: "cover/",
  cv: "cv/",
} as const;

/**
 * Lets the signed-in member permanently delete their own account, as required
 * by the App Store (guideline 5.1.1(v)) and Google Play.
 *
 * Order matters: the app data goes first and the Better Auth user last, so a
 * failure part way leaves a signed-in member who can simply try again.
 */
export const deleteMyAccount = authAction({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const user = ctx.user;
    const userId = user._id;
    const { auth, headers } = await authComponent.getAuth(createAuth, ctx);

    if (user.role === "admin") {
      await assertAnotherAdministratorRemains(auth, headers);
    }

    while (
      await ctx.runMutation(internal.auth.accountDeletion.anonymizeReports, {
        userId,
      })
    ) {
      // Keep going until every report filed by this member is anonymized.
    }

    let complete = false;
    for (let pass = 0; pass < MAX_CASCADE_PASSES && !complete; pass++) {
      const counts = await runCascadeDelete(ctx, "user", userId);
      complete = Object.entries(counts).every(
        ([table, count]) => table === "user" || count === 0,
      );
    }
    if (!complete) {
      throw new Error("Account deletion did not finish; please try again.");
    }

    const fileKeys = Object.entries(PROFILE_FILE_PREFIXES).flatMap(
      ([field, prefix]) => {
        const key = user[field as keyof typeof PROFILE_FILE_PREFIXES];
        return typeof key === "string" && key.startsWith(prefix) ? [key] : [];
      },
    );
    if (fileKeys.length > 0) {
      await ctx.runMutation(internal.auth.accountDeletion.deleteProfileFiles, {
        keys: fileKeys,
      });
    }

    const authContext = await auth.$context;
    await authContext.internalAdapter.deleteUser(userId);
    return null;
  },
});

/**
 * Reports stay for moderation history but no longer point to the member.
 * Returns true while more reports remain to anonymize.
 */
export const anonymizeReports = internalMutation({
  args: { userId: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { userId }) => {
    const reports = await ctx.db
      .query("reports")
      .withIndex("by_reporterId_and_targetType_and_targetId", (q) =>
        q.eq("reporterId", userId),
      )
      .take(REPORT_BATCH);
    for (const report of reports) {
      await ctx.db.patch(report._id, {
        reporterId: DELETED_REPORTER_ID,
        reporterName: undefined,
      });
    }
    return reports.length === REPORT_BATCH;
  },
});

export const deleteProfileFiles = internalMutation({
  args: { keys: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, { keys }) => {
    for (const key of keys) {
      try {
        await r2.deleteObject(ctx, key);
      } catch (error) {
        console.error("Unable to delete profile file", error);
      }
    }
    return null;
  },
});
