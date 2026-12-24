import { partial } from "convex-helpers/validators";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  projectPublicUser,
  PublicUser,
  publicUserValidator,
} from "./publicUser";
import schema from "./schema";

export const getAllUsers = query({
  args: {},
  returns: v.array(publicUserValidator),
  handler: async (ctx) => {
    const users = await ctx.db.query("user").take(100);
    return users.map((user) => projectPublicUser(user));
  },
});

export const getUserBySlug = query({
  args: { slug: v.string(), viewerId: v.optional(v.string()) },
  returns: v.union(publicUserValidator, v.null()),
  handler: async (ctx, { slug, viewerId }) => {
    const user = await ctx.db
      .query("user")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();

    return user ? projectPublicUser(user, { viewerId }) : null;
  },
});

export const getUserById = query({
  args: { id: v.string(), viewerId: v.optional(v.string()) },
  returns: v.union(publicUserValidator, v.null()),
  handler: async (ctx, { id, viewerId }) => {
    const normalizedId = ctx.db.normalizeId("user", id);
    if (!normalizedId) return null;
    const user = await ctx.db.get(normalizedId);
    return user ? projectPublicUser(user, { viewerId }) : null;
  },
});

export const getContactEmailById = query({
  args: { id: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { id }) => {
    const normalizedId = ctx.db.normalizeId("user", id);
    if (!normalizedId) return null;
    return (await ctx.db.get(normalizedId))?.email ?? null;
  },
});

export const getAdministratorIds = query({
  args: {},
  returns: v.array(v.string()),
  handler: async (ctx) => {
    const administrators = await ctx.db
      .query("user")
      .withIndex("by_role", (q) => q.eq("role", "admin"))
      .take(100);

    return administrators.map((administrator) => administrator._id);
  },
});

export const userValidator = schema.tables.user.validator;

export type UserType = PublicUser;

export const updateUser = mutation({
  args: {
    id: v.id("user"),
    patch: partial(userValidator),
  },
  handler: async (ctx, { id, patch }) => {
    await ctx.db.patch(id, patch);
  },
});

/**
 * Removes the retired `isPublic` and `showEmail` flags from a batch of users,
 * so a later release can drop them from the schema. Run through
 * internal.auth.users.clearRetiredProfileFlags.
 */
export const clearRetiredProfileFlags = mutation({
  args: { cursor: v.union(v.string(), v.null()) },
  returns: v.object({
    cleared: v.number(),
    continueCursor: v.string(),
    isDone: v.boolean(),
  }),
  handler: async (ctx, { cursor }) => {
    const result = await ctx.db
      .query("user")
      .paginate({ cursor, numItems: 200 });
    let cleared = 0;
    for (const user of result.page) {
      if (user.isPublic === undefined && user.showEmail === undefined) continue;
      await ctx.db.patch(user._id, { isPublic: undefined, showEmail: undefined });
      cleared += 1;
    }
    return {
      cleared,
      continueCursor: result.continueCursor,
      isDone: result.isDone,
    };
  },
});
