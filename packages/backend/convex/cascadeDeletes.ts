import { CascadingDeletes } from "@sholajegede/convex-cascading-deletes";
import { components, internal } from "./_generated/api";
import { ActionCtx } from "./_generated/server";

/**
 * Configuration des relations parent-enfant pour le cascade delete.
 *
 * Arbre de dépendances pour `user` (suppression de compte, voir
 * auth/accountDeletion.ts) : tout ce qu'un membre possède ou a écrit.
 *   user
 *   ├── communities, posts, JobOffer, RealestateListing, providers (auteur)
 *   ├── service_provider, founders, rentalFiles, rentalDocuments
 *   ├── communityMembers, communityMessages
 *   ├── postLikes, postComments, postCommentLikes,
 *   │   postCommentReplies, postCommentReplyLikes
 *   ├── bookmarks, notifications, uploadGrants
 *   └── jobApplications, rentalApplications (candidatures envoyées)
 * Le document `user` lui-même vit dans le composant Better Auth : le deleter
 * l'ignore et accountDeletion.ts le supprime en dernier.
 *
 * Arbre de dépendances pour `communities` :
 *   communities
 *   ├── communityMembers   (by_communityId → communityId)
 *   ├── communityMessages   (by_communityId → communityId)
 *   └── posts               (by_communityId → communityId)
 *       ├── postLikes        (by_postId → postId)
 *       ├── postComments     (by_postId → postId)
 *       │   ├── postCommentLikes   (by_commentId → commentId)
 *       │   └── postCommentReplies (by_commentId → commentId)
 *       │       └── postCommentReplyLikes (by_replyId → replyId)
 *       ├── bookmarks        (by_resourceId → resourceId)
 *       └── postTranslations (by_post → postId)
 *
 * Les fichiers R2, les compteurs de vues et les notifications liées à un
 * slug sont nettoyés par le deleter (cascadeHelpers.deleteDocument).
 */
export const cascadeRelationships = [
  // --- user → everything the member owns or wrote ---
  {
    sourceTable: "communities",
    targetTable: "user",
    indexName: "by_authorId",
    fieldName: "authorId",
  },
  {
    sourceTable: "posts",
    targetTable: "user",
    indexName: "by_authorId",
    fieldName: "authorId",
  },
  {
    sourceTable: "JobOffer",
    targetTable: "user",
    indexName: "by_authorId",
    fieldName: "authorId",
  },
  {
    sourceTable: "RealestateListing",
    targetTable: "user",
    indexName: "by_authorId",
    fieldName: "authorId",
  },
  {
    sourceTable: "providers",
    targetTable: "user",
    indexName: "by_authorId_and_status",
    fieldName: "authorId",
  },
  {
    sourceTable: "service_provider",
    targetTable: "user",
    indexName: "by_userId",
    fieldName: "userId",
  },
  {
    sourceTable: "founders",
    targetTable: "user",
    indexName: "by_userId",
    fieldName: "userId",
  },
  {
    sourceTable: "rentalFiles",
    targetTable: "user",
    indexName: "by_userId",
    fieldName: "userId",
  },
  {
    sourceTable: "rentalDocuments",
    targetTable: "user",
    indexName: "by_userId",
    fieldName: "userId",
  },
  {
    sourceTable: "communityMembers",
    targetTable: "user",
    indexName: "by_userId",
    fieldName: "userId",
  },
  {
    sourceTable: "communityMessages",
    targetTable: "user",
    indexName: "by_authorId",
    fieldName: "authorId",
  },
  {
    sourceTable: "postLikes",
    targetTable: "user",
    indexName: "by_userId",
    fieldName: "userId",
  },
  {
    sourceTable: "postComments",
    targetTable: "user",
    indexName: "by_authorId",
    fieldName: "authorId",
  },
  {
    sourceTable: "postCommentLikes",
    targetTable: "user",
    indexName: "by_userId",
    fieldName: "userId",
  },
  {
    sourceTable: "postCommentReplies",
    targetTable: "user",
    indexName: "by_authorId",
    fieldName: "authorId",
  },
  {
    sourceTable: "postCommentReplyLikes",
    targetTable: "user",
    indexName: "by_userId",
    fieldName: "userId",
  },
  {
    sourceTable: "bookmarks",
    targetTable: "user",
    indexName: "by_userId",
    fieldName: "userId",
  },
  {
    sourceTable: "notifications",
    targetTable: "user",
    indexName: "by_userId",
    fieldName: "userId",
  },
  {
    sourceTable: "uploadGrants",
    targetTable: "user",
    indexName: "by_userId",
    fieldName: "userId",
  },
  {
    sourceTable: "jobApplications",
    targetTable: "user",
    indexName: "by_candidateId",
    fieldName: "candidateId",
  },
  {
    sourceTable: "rentalApplications",
    targetTable: "user",
    indexName: "by_candidateId",
    fieldName: "candidateId",
  },

  // --- communities → children ---
  {
    sourceTable: "communityMembers",
    targetTable: "communities",
    indexName: "by_communityId",
    fieldName: "communityId",
  },
  {
    sourceTable: "communityMessages",
    targetTable: "communities",
    indexName: "by_communityId",
    fieldName: "communityId",
  },
  {
    sourceTable: "posts",
    targetTable: "communities",
    indexName: "by_communityId",
    fieldName: "communityId",
  },

  // --- posts → children ---
  {
    sourceTable: "postLikes",
    targetTable: "posts",
    indexName: "by_postId",
    fieldName: "postId",
  },
  {
    sourceTable: "postComments",
    targetTable: "posts",
    indexName: "by_postId",
    fieldName: "postId",
  },
  {
    sourceTable: "bookmarks",
    targetTable: "posts",
    indexName: "by_resourceId",
    fieldName: "resourceId",
  },
  {
    sourceTable: "postTranslations",
    targetTable: "posts",
    indexName: "by_post",
    fieldName: "postId",
  },

  // --- postComments → children ---
  {
    sourceTable: "postCommentLikes",
    targetTable: "postComments",
    indexName: "by_commentId",
    fieldName: "commentId",
  },
  {
    sourceTable: "postCommentReplies",
    targetTable: "postComments",
    indexName: "by_commentId",
    fieldName: "commentId",
  },

  // --- postCommentReplies → children ---
  {
    sourceTable: "postCommentReplyLikes",
    targetTable: "postCommentReplies",
    indexName: "by_replyId",
    fieldName: "replyId",
  },

  // --- jobs → children ---
  {
    sourceTable: "jobTranslations",
    targetTable: "JobOffer",
    indexName: "by_job",
    fieldName: "jobId",
  },
  {
    sourceTable: "JobContactInfo",
    targetTable: "JobOffer",
    indexName: "by_jobId",
    fieldName: "jobId",
  },
  {
    sourceTable: "bookmarks",
    targetTable: "JobOffer",
    indexName: "by_resourceId",
    fieldName: "resourceId",
  },
  {
    sourceTable: "jobApplications",
    targetTable: "JobOffer",
    indexName: "by_jobId_and_candidateId",
    fieldName: "jobId",
  },

  // --- listings → children ---
  {
    sourceTable: "listingTranslations",
    targetTable: "RealestateListing",
    indexName: "by_listing",
    fieldName: "listingId",
  },
  {
    sourceTable: "RealestateContactInfo",
    targetTable: "RealestateListing",
    indexName: "by_listingId",
    fieldName: "listingId",
  },
  {
    sourceTable: "bookmarks",
    targetTable: "RealestateListing",
    indexName: "by_resourceId",
    fieldName: "resourceId",
  },
  {
    sourceTable: "rentalApplications",
    targetTable: "RealestateListing",
    indexName: "by_listingId_and_candidateId",
    fieldName: "listingId",
  },
];

export const cascadingDeletes = new CascadingDeletes(
  components.convexCascadingDeletes,
  {
    relationships: cascadeRelationships,
  },
);

/**
 * Helper générique pour exécuter une suppression en cascade
 * sans avoir à réécrire le resolver et le deleter à chaque fois.
 */
export async function runCascadeDelete(
  ctx: ActionCtx,
  table: string,
  id: string,
): Promise<Record<string, number>> {
  return await cascadingDeletes.deleteWithCascade(ctx, {
    table,
    id,
    resolver: async (sourceTable, parentTable, parentId) => {
      const rel = cascadeRelationships.find(
        (r) => r.sourceTable === sourceTable && r.targetTable === parentTable,
      );
      if (!rel) return [];
      return await ctx.runQuery(internal.cascadeHelpers.resolveChildren, {
        sourceTable,
        indexName: rel.indexName,
        fieldName: rel.fieldName,
        parentId,
      });
    },
    deleter: async (targetTable, targetId) => {
      if (targetTable === "user") {
        return;
      }
      await ctx.runMutation(internal.cascadeHelpers.deleteDocument, {
        table: targetTable,
        id: targetId,
      });
    },
  });
}
