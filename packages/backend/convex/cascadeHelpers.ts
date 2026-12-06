import {
  customCtx,
  customMutation,
} from "convex-helpers/server/customFunctions";
import { Triggers } from "convex-helpers/server/triggers";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { DataModel, Doc, Id, TableNames } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
} from "./_generated/server";
import {
  communityMembersCount,
  communityPostsCount,
  postCommentsCount,
  postLikesCount,
  postShuffle,
  postSortedByDate,
  postSortedByLikes,
} from "./aggregates";
import { r2 } from "./integrations/r2";
import { releaseApplicationCv } from "./jobs/applicationCv";

/** Upper bound of children resolved per relationship in one cascade pass. */
const MAX_CHILDREN = 1000;

const triggers = new Triggers<DataModel>();
triggers.register("postLikes", postLikesCount.trigger());
triggers.register("postComments", postCommentsCount.trigger());
triggers.register("posts", communityPostsCount.trigger());
triggers.register("communityMembers", communityMembersCount.trigger());
triggers.register("posts", postShuffle.trigger());
triggers.register("posts", postSortedByDate.trigger());
triggers.register("posts", postSortedByLikes.trigger());

const mutationWithTriggers = customMutation(
  internalMutation,
  customCtx(triggers.wrapDB),
);

/**
 * Generic resolver : trouve tous les documents enfants dans `sourceTable`
 * dont le champ `fieldName` (indexé par `indexName`) vaut `parentId`.
 * Retourne un tableau d'IDs (strings).
 */
export const resolveChildren = internalQuery({
  args: {
    sourceTable: v.string(),
    indexName: v.string(),
    fieldName: v.string(),
    parentId: v.string(),
  },
  handler: async (ctx, args) => {
    const docs = await ctx.db
      .query(args.sourceTable as TableNames)
      .withIndex(args.indexName as never, (q) =>
        q.eq(args.fieldName as never, args.parentId as never),
      )
      .take(MAX_CHILDREN);
    return docs.map((d) => d._id);
  },
});

/** Upper bound of daily view counters removed with one publication. */
const MAX_VIEW_BUCKETS = 500;

async function deleteStoredFile(ctx: MutationCtx, key: string) {
  try {
    await r2.deleteObject(ctx, key);
  } catch (error) {
    console.error(`Unable to delete stored file ${key}`, error);
  }
}

async function deleteViewCounters(ctx: MutationCtx, resourceKey: string) {
  const buckets = await ctx.db
    .query("publicationViews")
    .withIndex("by_resourceKey_and_day", (q) => q.eq("resourceKey", resourceKey))
    .take(MAX_VIEW_BUCKETS);
  for (const bucket of buckets) await ctx.db.delete(bucket._id);
}

/**
 * Releases what a document owns outside the cascade graph (stored files, view
 * counters, notifications pointing at its slug) right before it is deleted.
 */
async function releaseOwnedResources(
  ctx: MutationCtx,
  table: TableNames,
  doc: Doc<TableNames>,
) {
  switch (table) {
    case "posts": {
      const { slug } = doc as Doc<"posts">;
      await ctx.scheduler.runAfter(
        0,
        internal.notifications.mutations.deleteByPost,
        { slug },
      );
      return;
    }
    case "communities": {
      const { slug } = doc as Doc<"communities">;
      await ctx.scheduler.runAfter(
        0,
        internal.notifications.mutations.deleteByCommunity,
        { slug },
      );
      return;
    }
    case "postLikes": {
      // Same bookkeeping as an unlike: keeps the "most liked" sort honest.
      const post = await ctx.db.get((doc as Doc<"postLikes">).postId);
      if (post) {
        await ctx.db.patch(post._id, {
          likesCount: Math.max(0, (post.likesCount ?? 1) - 1),
        });
      }
      return;
    }
    case "JobOffer":
      await deleteViewCounters(ctx, `job:${doc._id}`);
      return;
    case "RealestateListing": {
      const listing = doc as Doc<"RealestateListing">;
      for (const image of listing.images) {
        if (image.storageId) await deleteStoredFile(ctx, image.storageId);
      }
      await deleteViewCounters(ctx, `listing:${listing._id}`);
      return;
    }
    case "providers": {
      const provider = doc as Doc<"providers">;
      if (provider.logo) await deleteStoredFile(ctx, provider.logo.storageId);
      for (const image of provider.images) {
        await deleteStoredFile(ctx, image.storageId);
      }
      return;
    }
    case "rentalDocuments":
      await deleteStoredFile(ctx, (doc as Doc<"rentalDocuments">).key);
      return;
    case "uploadGrants":
      // A grant still present was never attached to anything: the uploaded
      // file (if any) has no other owner.
      await deleteStoredFile(ctx, (doc as Doc<"uploadGrants">).key);
      return;
    case "jobApplications": {
      const application = doc as Doc<"jobApplications">;
      if (application.cvPurgedAt === undefined) {
        await releaseApplicationCv(ctx, application);
      }
      return;
    }
    default:
      return;
  }
}

/**
 * Generic deleter : supprime un document par table et ID,
 * avec les triggers activés pour mettre à jour les aggregates.
 * Idempotent : un document déjà supprimé (reprise après échec) est ignoré.
 */
export const deleteDocument = mutationWithTriggers({
  args: {
    table: v.string(),
    id: v.string(),
  },
  handler: async (ctx, args) => {
    const table = args.table as TableNames;
    const id = ctx.db.normalizeId(table, args.id);
    if (!id) return;
    const doc = await ctx.db.get(id);
    if (!doc) return;
    await releaseOwnedResources(ctx, table, doc);
    await ctx.db.delete(id as Id<TableNames>);
  },
});
