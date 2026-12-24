import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { components } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import { authComponent } from "../auth/auth";
import { query } from "../functions";
import { r2 } from "../integrations/r2";
import { resolveListingImages } from "../listings/imageUrls";

const emptyPage = () => ({
  page: [],
  isDone: true,
  continueCursor: "",
});

export function isPublicProfilePost(
  post: Pick<Doc<"posts">, "scope" | "communityId">,
  community: Pick<Doc<"communities">, "privacy"> | null,
) {
  if (post.communityId) return community?.privacy === "public";
  return post.scope !== "community";
}

/** Personal publications are never selected by a caller-supplied user id. */
export const getMyJobOffers = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return emptyPage();
    return await ctx.db
      .query("JobOffer")
      .withIndex("by_authorId", (q) => q.eq("authorId", user._id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

export const getMyListings = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return emptyPage();
    return await ctx.db
      .query("RealestateListing")
      .withIndex("by_authorId", (q) => q.eq("authorId", user._id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

export const getMyProviders = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return emptyPage();
    return await ctx.db
      .query("providers")
      .withIndex("by_authorId_and_status", (q) => q.eq("authorId", user._id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

export const getMyPosts = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return emptyPage();
    return await ctx.db
      .query("posts")
      .withIndex("by_authorId", (q) => q.eq("authorId", user._id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

export const getMyCommunities = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return emptyPage();

    const memberships = await ctx.db
      .query("communityMembers")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .order("desc")
      .paginate(args.paginationOpts);
    const communities = await Promise.all(
      memberships.page.map(async (membership) => {
        const community = await ctx.db.get(membership.communityId);
        return community
          ? {
              _id: community._id,
              name: community.name,
              slug: community.slug,
              role: membership.role,
            }
          : null;
      }),
    );

    return {
      ...memberships,
      page: communities.filter(
        (community): community is NonNullable<typeof community> =>
          community !== null,
      ),
    };
  },
});

export const getMyApplications = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return emptyPage();

    const applications = await ctx.db
      .query("jobApplications")
      .withIndex("by_candidateId", (q) => q.eq("candidateId", user._id))
      .order("desc")
      .paginate(args.paginationOpts);
    const page = await Promise.all(
      applications.page.map(async (application) => {
        const job = await ctx.db.get(application.jobId);
        return {
          _id: application._id,
          appliedAt: application.appliedAt,
          emailStatus: application.emailStatus ?? "pending",
          job: job ? { title: job.title, slug: job.slug, company: job.company } : null,
        };
      }),
    );

    return { ...applications, page };
  },
});

export const getPublicActivity = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    const profile = await ctx.runQuery(
      components.betterAuth.users.getUserById,
      { id: args.userId, viewerId: user?._id },
    );
    if (!profile || !profile.isPublic && profile._id !== user?._id) {
      return [];
    }

    const [jobs, listings, posts] = await Promise.all([
      ctx.db
        .query("JobOffer")
        .withIndex("by_authorId", (q) => q.eq("authorId", args.userId))
        .order("desc")
        .take(100),
      ctx.db
        .query("RealestateListing")
        .withIndex("by_authorId", (q) => q.eq("authorId", args.userId))
        .order("desc")
        .take(100),
      ctx.db
        .query("posts")
        .withIndex("by_authorId", (q) => q.eq("authorId", args.userId))
        .order("desc")
        .take(4),
    ]);

    const publicPosts = await Promise.all(
      posts.map(async (post) => {
        const community = post.communityId
          ? await ctx.db.get(post.communityId)
          : null;
        return isPublicProfilePost(post, community) ? post : null;
      }),
    );

    const items = [
      ...jobs
        .filter((job) => job.status === undefined || job.status === "active")
        .map((job) => ({
          kind: "job" as const,
          title: job.title,
          href: `/jobs/${job.slug}`,
          subtitle: [job.company, job.city].filter(Boolean).join(" · "),
          createdAt: job._creationTime,
          listingImage: undefined as Doc<"RealestateListing">["images"][number] | undefined,
          price: undefined as number | undefined,
          listingMode: undefined as "rent" | "sale" | undefined,
        })),
      ...listings
        .filter((listing) => listing.status === undefined || listing.status === "active")
        .map((listing) => ({
          kind: "listing" as const,
          title: listing.title,
          href: `/listing/${listing.slug}`,
          subtitle: [listing.neighborhood, listing.city].filter(Boolean).join(", "),
          createdAt: listing._creationTime,
          listingImage: listing.images[0],
          price: listing.price,
          listingMode: listing.listingMode,
        })),
      ...publicPosts
        .filter((post): post is NonNullable<typeof post> => post !== null)
        .map((post) => ({
          kind: "post" as const,
          title: post.title,
          href: post.communitySlug
            ? `/communities/${post.communitySlug}/${post.slug}`
            : `/posts/${post.slug}`,
          subtitle: post.communityName ?? "",
          createdAt: post._creationTime,
          listingImage: undefined as Doc<"RealestateListing">["images"][number] | undefined,
          price: undefined as number | undefined,
          listingMode: undefined as "rent" | "sale" | undefined,
        })),
    ]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 8);

    // Only the listing thumbnails shown on the profile are signed.
    return await Promise.all(
      items.map(async ({ listingImage, ...item }) => {
        const [resolved] = listingImage
          ? await resolveListingImages([listingImage], (key) => r2.getUrl(key))
          : [];
        return { ...item, image: resolved?.url || null };
      }),
    );
  },
});
