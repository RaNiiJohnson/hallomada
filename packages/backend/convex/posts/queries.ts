import { v } from "convex/values";
import Rand from "rand-seed";
import { components } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import { DatabaseReader, query, type QueryCtx } from "../_generated/server";
import {
  postCommentsCount,
  postLikesCount,
  postShuffle,
  postSortedByDate,
  postSortedByLikes,
} from "../aggregates";
import { authComponent } from "../auth/auth";
import { r2 } from "../integrations/r2";
import { publicAuthorOrFallback } from "./publicAuthor";

type AuthUser = Awaited<ReturnType<typeof authComponent.safeGetAuthUser>>;

// ─── Helpers réutilisables

/** Public author card for a post. Uploaded avatars are stored as R2 keys
 * ("profile/…"), so they are signed into a URL here like on the profile page. */
async function getPostAuthor(
  ctx: QueryCtx,
  post: { authorId: string; authorName?: string },
) {
  const author = publicAuthorOrFallback(
    await ctx.runQuery(components.betterAuth.users.getUserById, {
      id: post.authorId,
    }),
    post,
  );
  return author.image?.startsWith("profile/")
    ? { ...author, image: await r2.getUrl(author.image) }
    : author;
}

const MAX_COUNTED_LIKES = 100;

/**
 * Like count and the viewer's like from one bounded read. Only when the batch
 * is full can the viewer's like be outside it, so only then is it looked up.
 */
async function countLikes(
  likes: { userId: string }[],
  user: AuthUser,
  findViewerLike: (userId: string) => Promise<unknown>,
) {
  let userHasLiked = false;
  if (user) {
    userHasLiked =
      likes.some((like) => like.userId === user._id) ||
      (likes.length === MAX_COUNTED_LIKES && (await findViewerLike(user._id)) !== null);
  }
  return { likesCount: likes.length, userHasLiked };
}

async function getReplyWithLikes(
  db: DatabaseReader,
  reply: Doc<"postCommentReplies">,
  user: AuthUser,
) {
  const likes = await db
    .query("postCommentReplyLikes")
    .withIndex("by_replyId", (q) => q.eq("replyId", reply._id))
    .take(MAX_COUNTED_LIKES);
  const counts = await countLikes(likes, user, (userId) =>
    db
      .query("postCommentReplyLikes")
      .withIndex("by_replyId_and_userId", (q) =>
        q.eq("replyId", reply._id).eq("userId", userId),
      )
      .unique(),
  );
  return { ...reply, ...counts };
}

/** Clamps client-supplied paging so one call cannot read the whole feed. */
const MAX_FEED_ITEMS = 100;
const MAX_FEED_OFFSET = 10_000;
function clampPage(offset: number, numItems: number) {
  return {
    offset: Math.max(0, Math.min(Math.floor(offset) || 0, MAX_FEED_OFFSET)),
    numItems: Math.max(1, Math.min(Math.floor(numItems) || 1, MAX_FEED_ITEMS)),
  };
}

/** Counts, the viewer's like and bookmark, and the author card of a feed post. */
async function enrichPost(
  ctx: QueryCtx,
  post: Doc<"posts">,
  user: AuthUser,
  known: { isBookmarked?: boolean } = {},
) {
  const [likesCount, commentsCount, existingLike, existingBookmark, author] =
    await Promise.all([
      postLikesCount.count(ctx, { namespace: post._id }),
      postCommentsCount.count(ctx, { namespace: post._id }),
      user
        ? ctx.db
            .query("postLikes")
            .withIndex("by_postId_and_userId", (q) =>
              q.eq("postId", post._id).eq("userId", user._id),
            )
            .unique()
        : null,
      user && known.isBookmarked === undefined
        ? ctx.db
            .query("bookmarks")
            .withIndex("by_userId_and_resourceType_and_resourceId", (q) =>
              q
                .eq("userId", user._id)
                .eq("resourceType", "post")
                .eq("resourceId", post._id),
            )
            .unique()
        : null,
      getPostAuthor(ctx, post),
    ]);

  return {
    ...post,
    likesCount,
    commentsCount,
    userHasLiked: existingLike !== null,
    isBookmarked: known.isBookmarked ?? existingBookmark !== null,
    author,
  };
}

function compactPosts<T>(posts: (T | null)[]): T[] {
  return posts.filter((post): post is T => post !== null);
}

// Fisher-Yates
function shuffle<T>(array: T[], rand: Rand): T[] {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(rand.next() * (i + 1));
    [array[i], array[j]] = [array[j]!, array[i]!];
  }
  return array;
}

async function getCommentWithMeta(
  db: DatabaseReader,
  comment: Doc<"postComments">,
  user: AuthUser,
) {
  const [commentLikes, replies] = await Promise.all([
    db
      .query("postCommentLikes")
      .withIndex("by_commentId", (q) => q.eq("commentId", comment._id))
      .take(MAX_COUNTED_LIKES),
    db
      .query("postCommentReplies")
      .withIndex("by_commentId", (q) => q.eq("commentId", comment._id))
      .take(100),
  ]);

  const [counts, repliesWithLikes] = await Promise.all([
    countLikes(commentLikes, user, (userId) =>
      db
        .query("postCommentLikes")
        .withIndex("by_commentId_and_userId", (q) =>
          q.eq("commentId", comment._id).eq("userId", userId),
        )
        .unique(),
    ),
    Promise.all(replies.map((reply) => getReplyWithLikes(db, reply, user))),
  ]);

  return { ...comment, ...counts, replies: repliesWithLikes };
}

// ─── Queries

export const getPostWithMeta = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    const post = await ctx.db
      .query("posts")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!post) return null;

    const [likesCount, commentsCount, comments] = await Promise.all([
      postLikesCount.count(ctx, { namespace: post._id }),
      postCommentsCount.count(ctx, { namespace: post._id }),
      ctx.db
        .query("postComments")
        .withIndex("by_postId", (q) => q.eq("postId", post._id))
        .take(100),
    ]);

    const [commentsWithMeta, existingLike, existingBookmark] = await Promise.all([
      Promise.all(comments.map((comment) => getCommentWithMeta(ctx.db, comment, user))),
      user
        ? ctx.db
            .query("postLikes")
            .withIndex("by_postId_and_userId", (q) =>
              q.eq("postId", post._id).eq("userId", user._id),
            )
            .unique()
        : null,
      user
        ? ctx.db
            .query("bookmarks")
            .withIndex("by_userId_and_resourceType_and_resourceId", (q) =>
              q
                .eq("userId", user._id)
                .eq("resourceType", "post")
                .eq("resourceId", post._id),
            )
            .unique()
        : null,
    ]);

    return {
      ...post,
      likesCount,
      userHasLiked: existingLike !== null,
      isBookmarked: existingBookmark !== null,
      comments: commentsWithMeta,
      commentsCount,
    };
  },
});

/** Title and excerpt for a post page's metadata, without its comments. */
export const getPostMetadata = query({
  args: { slug: v.string() },
  returns: v.union(v.null(), v.object({ title: v.string(), excerpt: v.string() })),
  handler: async (ctx, { slug }) => {
    const post = await ctx.db
      .query("posts")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!post) return null;
    return { title: post.title, excerpt: post.content.substring(0, 160) };
  },
});

const emptyFeed = { posts: [], hasMore: false, hasPrevPage: false, totalCount: 0 };

export const getShuffledPosts = query({
  args: {
    seed: v.string(), // fixe pour toute la session → même ordre
    offset: v.number(), // 0, 10, 20, ...
    numItems: v.number(), // 10 par page
  },
  handler: async (ctx, args) => {
    const { offset, numItems } = clampPage(args.offset, args.numItems);
    const user = await authComponent.safeGetAuthUser(ctx);
    const count = await postShuffle.count(ctx);
    if (count === 0) return emptyFeed;

    // Génère l'ordre shufflé une fois avec le seed
    const rand = new Rand(args.seed);
    const allIndexes = Array.from({ length: count }, (_, i) => i);
    shuffle(allIndexes, rand);

    const pageIndexes = allIndexes.slice(offset, offset + numItems);
    const atIndexes = await Promise.all(
      pageIndexes.map((i) => postShuffle.at(ctx, i)),
    );

    const posts = await Promise.all(
      atIndexes.map(async ({ id }) => {
        const post = await ctx.db.get(id);
        return post ? await enrichPost(ctx, post, user) : null;
      }),
    );

    return {
      posts: compactPosts(posts),
      hasMore: offset + numItems < count,
      hasPrevPage: offset > 0,
      totalCount: count,
    };
  },
});

export const getSortedPosts = query({
  args: {
    order: v.union(v.literal("asc"), v.literal("desc")),
    offset: v.number(),
    numItems: v.number(),
  },
  handler: async (ctx, args) => {
    const { offset, numItems } = clampPage(args.offset, args.numItems);
    const user = await authComponent.safeGetAuthUser(ctx);
    const count = await postSortedByDate.count(ctx);
    if (count === 0) return emptyFeed;

    const pageIndexes = Array.from({ length: numItems }, (_, i) => {
      const idx = offset + i;
      if (idx >= count) return null;
      return args.order === "desc" ? count - 1 - idx : idx;
    }).filter((i): i is number => i !== null);

    const atIndexes = await Promise.all(
      pageIndexes.map((i) => postSortedByDate.at(ctx, i)),
    );

    const posts = await Promise.all(
      atIndexes.map(async (atIdx) => {
        if (!atIdx) return null;
        const post = await ctx.db.get(atIdx.id);
        return post ? await enrichPost(ctx, post, user) : null;
      }),
    );

    return {
      posts: compactPosts(posts),
      hasMore: offset + numItems < count,
      hasPrevPage: offset > 0,
      totalCount: count,
    };
  },
});

export const getSortedByLikes = query({
  args: {
    offset: v.number(),
    numItems: v.number(),
  },
  handler: async (ctx, args) => {
    const { offset, numItems } = clampPage(args.offset, args.numItems);
    const user = await authComponent.safeGetAuthUser(ctx);
    const count = await postSortedByLikes.count(ctx);
    if (count === 0) return emptyFeed;

    // Descending order: most likes first
    const pageIndexes = Array.from({ length: numItems }, (_, i) => {
      const idx = offset + i;
      if (idx >= count) return null;
      return count - 1 - idx;
    }).filter((i): i is number => i !== null);

    const atIndexes = await Promise.all(
      pageIndexes.map((i) => postSortedByLikes.at(ctx, i)),
    );

    const posts = await Promise.all(
      atIndexes.map(async (atIdx) => {
        if (!atIdx) return null;
        const post = await ctx.db.get(atIdx.id);
        return post ? await enrichPost(ctx, post, user) : null;
      }),
    );

    return {
      posts: compactPosts(posts),
      hasMore: offset + numItems < count,
      hasPrevPage: offset > 0,
      totalCount: count,
    };
  },
});

export const getBookmarkedPosts = query({
  args: {
    offset: v.number(),
    numItems: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return emptyFeed;

    const { offset, numItems } = clampPage(
      Math.min(args.offset, 1000),
      Math.min(args.numItems, 50),
    );
    const bookmarks = await ctx.db
      .query("bookmarks")
      .withIndex("by_userId_and_resourceType_and_resourceId", (q) =>
        q.eq("userId", user._id).eq("resourceType", "post"),
      )
      .order("desc")
      .take(offset + numItems + 1);

    if (bookmarks.length === 0) return emptyFeed;

    const hasMore = bookmarks.length > offset + numItems;
    const pageBookmarks = bookmarks.slice(offset, offset + numItems);

    const posts = await Promise.all(
      pageBookmarks.map(async (b) => {
        const postId = ctx.db.normalizeId("posts", b.resourceId);
        const post = postId ? await ctx.db.get(postId) : null;
        return post ? await enrichPost(ctx, post, user, { isBookmarked: true }) : null;
      }),
    );

    return {
      posts: compactPosts(posts),
      hasMore,
      hasPrevPage: offset > 0,
      totalCount: hasMore ? offset + numItems + 1 : offset + pageBookmarks.length,
    };
  },
});
