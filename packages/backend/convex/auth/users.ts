import { partial } from "convex-helpers/validators";
import { v } from "convex/values";
import { components, internal } from "../_generated/api";
import type { Doc as BetterAuthDoc } from "../betterAuth/_generated/dataModel";
import { UserType, userValidator } from "../betterAuth/users";
import { publicUserValidator } from "../betterAuth/publicUser";
import {
  authMutation,
  internalMutation,
  internalQuery,
  query,
} from "../functions";
import { authComponent } from "./auth";
import { r2 } from "../integrations/r2";
import { normalizeProfilePatch } from "./profilePatch";

async function resolveProfileImages(user: UserType): Promise<UserType> {
  const [image, coverImage] = await Promise.all([
    user.image?.startsWith("profile/") ? r2.getUrl(user.image) : user.image,
    user.coverImage?.startsWith("cover/")
      ? r2.getUrl(user.coverImage)
      : user.coverImage,
  ]);
  return { ...user, image, coverImage };
}

const editableUserFields = userValidator.pick(
  "name",
  "slug",
  "headline",
  "bio",
  "city",
  "country",
  "industry",
  "roles",
  "company",
  "field",
  "skills",
  "experienceYears",
  "arrivalDate",
  "journey",
  "status",
  "isServiceProvider",
  "badges",
  "contactWhatsapp",
  "contactFacebook",
  "contactInstagram",
  "contactLinkedin",
  "contactOther",
  // Retired: every profile is public and the email is never shown. Still
  // accepted so app builds released before that can save, then ignored.
  "isPublic",
  "showEmail",
);

export type UserWithRoleType = BetterAuthDoc<"user"> & {
  id: string;
  role?: string | undefined;
  banned: boolean | null;
  banReason?: (string | null) | undefined;
  banExpires?: (number | null) | undefined;
};

export const getUserBySlug = query({
  args: { slug: v.string() },
  returns: v.union(publicUserValidator, v.null()),
  handler: async (ctx, { slug }) => {
    const viewer = await authComponent.safeGetAuthUser(ctx);
    const user: UserType | null = await ctx.runQuery(
      components.betterAuth.users.getUserBySlug,
      {
        slug,
        viewerId: viewer?._id,
      },
    );

    if (!user) return null;

    return await resolveProfileImages(user);
  },
});

export const getUserById = query({
  args: { id: v.string() },
  returns: v.union(publicUserValidator, v.null()),
  handler: async (ctx, { id }) => {
    const viewer = await authComponent.safeGetAuthUser(ctx);
    const user: UserType | null = await ctx.runQuery(
      components.betterAuth.users.getUserById,
      {
        id,
        viewerId: viewer?._id,
      },
    );

    if (!user) return null;

    return await resolveProfileImages(user);
  },
});

export const getAllUsers = query({
  args: {},
  returns: v.array(publicUserValidator),
  handler: async (ctx) => {
    const users: UserType[] = await ctx.runQuery(
      components.betterAuth.users.getAllUsers,
      {},
    );

    const currentUser = await authComponent.safeGetAuthUser(ctx);

    const filtered = currentUser
      ? users.filter((u) => u._id !== currentUser._id)
      : users;

    // Resolve image URLs in this context
    return await Promise.all(filtered.map(resolveProfileImages));
  },
});

/**
 * Badges a member shows next to their name (community, job offers). Public,
 * like the name; empty for a deleted account.
 */
export const getPublicBadges = query({
  args: { userId: v.string() },
  returns: v.array(v.string()),
  handler: async (ctx, { userId }) => {
    const user: UserType | null = await ctx.runQuery(
      components.betterAuth.users.getUserById,
      { id: userId },
    );
    return user?.badges ?? [];
  },
});

export const getContactEmailById = internalQuery({
  args: { id: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { id }) => {
    return await ctx.runQuery(components.betterAuth.users.getContactEmailById, {
      id,
    });
  },
});

export const updateUser = authMutation({
  args: {
    patch: partial(editableUserFields),
  },
  handler: async (ctx, args) => {
    const user = ctx.user;
    // Retired flags from older app builds are dropped, never stored.
    const patch = { ...args.patch };
    delete patch.isPublic;
    delete patch.showEmail;
    await ctx.runMutation(components.betterAuth.users.updateUser, {
      id: user._id,
      patch: normalizeProfilePatch(patch, user),
    });

    // const distinctId = posthogDistinctId(user._id);
    // await posthog.identify(ctx, {
    //   distinctId,
    //   properties: {
    //     email: user.email,
    //     name: args.patch.name ?? user.name,
    //     role: args.patch.userType ?? user.userType,
    //   },
    // });

    // if (args.patch.userType) {
    //   await posthog.capture(ctx, {
    //     distinctId,
    //     event: "user_role_selected",
    //     properties: { role: args.patch.userType },
    //   });
    // }
  },
});

/**
 * One-off cleanup before `isPublic` and `showEmail` leave the schema:
 * `npx convex run auth/users:clearRetiredProfileFlags`. Walks every user in
 * batches, rescheduling itself until the table is done.
 */
export const clearRetiredProfileFlags = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  returns: v.null(),
  handler: async (ctx, { cursor }) => {
    const result = await ctx.runMutation(
      components.betterAuth.users.clearRetiredProfileFlags,
      { cursor: cursor ?? null },
    );
    console.log(`Cleared retired profile flags on ${result.cleared} users`);
    if (!result.isDone) {
      await ctx.scheduler.runAfter(
        0,
        internal.auth.users.clearRetiredProfileFlags,
        { cursor: result.continueCursor },
      );
    }
    return null;
  },
});
