/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { modules } from "../test.setup";
import { DELETED_REPORTER_ID } from "./accountDeletion";

type TestUser = {
  _id: string;
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: "admin" | "user";
  image?: string | null;
  coverImage?: string | null;
  cv?: string | null;
};

const authState = vi.hoisted(() => ({
  current: null as TestUser | null,
  administrators: 1,
  deletedUsers: [] as string[],
}));

const r2Mock = vi.hoisted(() => ({
  deleteObject: vi.fn(),
  getUrl: vi.fn(),
}));

vi.mock("../integrations/r2", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../integrations/r2")>();
  return { ...actual, r2: r2Mock };
});

vi.mock("../aggregates", async () => {
  const { aggregatesMock } = await import("../test.aggregates.mock");
  return aggregatesMock;
});

vi.mock("./auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./auth")>();
  const current = () => {
    if (!authState.current) throw new Error("Unauthorized");
    return authState.current;
  };
  return {
    ...actual,
    requireAuth: vi.fn(async () => ({ user: current() })),
    authComponent: {
      ...actual.authComponent,
      safeGetAuthUser: vi.fn(async () => authState.current),
      getAuth: vi.fn(async () => ({
        auth: {
          api: {
            listUsers: vi.fn(async () => ({
              users: [],
              total: authState.administrators,
            })),
          },
          $context: Promise.resolve({
            internalAdapter: {
              deleteUser: vi.fn(async (userId: string) => {
                authState.deletedUsers.push(userId);
              }),
            },
          }),
        },
        headers: new Headers(),
      })),
    },
  };
});

function member(id: string, overrides: Partial<TestUser> = {}): TestUser {
  return {
    _id: id,
    id,
    name: id,
    email: `${id}@example.com`,
    emailVerified: true,
    role: "user",
    ...overrides,
  };
}

const alice = member("alice", {
  image: "profile/alice.webp",
  coverImage: "https://images.example.com/cover.jpg",
  cv: "cv/alice.pdf",
});
const bob = member("bob");

const createTest = () => convexTest(schema, modules);

describe("deleteMyAccount", () => {
  let t: ReturnType<typeof createTest>;

  async function as<T>(user: TestUser, run: () => Promise<T>) {
    authState.current = user;
    return await run();
  }

  beforeEach(() => {
    authState.current = null;
    authState.administrators = 1;
    authState.deletedUsers = [];
    r2Mock.deleteObject.mockReset();
    t = createTest();
  });

  async function seed() {
    const aliceCommunity = await as(alice, () =>
      t.mutation(api.communities.mutations.createCommunity, {
        name: "Alice Community",
        theme: "Testing",
        description: "Owned by Alice",
        privacy: "public",
      }),
    );
    const alicePost = (await as(alice, () =>
      t.mutation(api.posts.mutations.createPost, {
        title: "Alice Post",
        content: "Written by Alice",
      }),
    )) as Id<"posts">;

    const bobCommunity = await as(bob, () =>
      t.mutation(api.communities.mutations.createCommunity, {
        name: "Bob Community",
        theme: "Testing",
        description: "Owned by Bob",
        privacy: "public",
      }),
    );
    const bobPost = (await as(bob, () =>
      t.mutation(api.posts.mutations.createPost, {
        title: "Bob Post",
        content: "Written by Bob",
        communityId: bobCommunity.comId,
      }),
    )) as Id<"posts">;

    await as(alice, async () => {
      await t.mutation(api.communities.mutations.joinCommunity, {
        communityId: bobCommunity.comId,
      });
      await t.mutation(api.posts.likes.mutations.likePost, { postId: bobPost });
      await t.mutation(api.posts.comments.mutations.addComment, {
        postId: bobPost,
        content: "Alice was here",
      });
      await t.mutation(api.reports.create, {
        target: { type: "post", id: bobPost },
        reason: "spam",
      });
    });

    await as(bob, async () => {
      await t.mutation(api.posts.likes.mutations.likePost, {
        postId: alicePost,
      });
      await t.mutation(api.posts.comments.mutations.addComment, {
        postId: alicePost,
        content: "Bob replies to Alice",
      });
    });

    return {
      aliceCommunity: aliceCommunity.comId,
      alicePost,
      bobCommunity: bobCommunity.comId,
      bobPost,
    };
  }

  it("refuses an anonymous caller", async () => {
    await expect(
      t.action(api.auth.accountDeletion.deleteMyAccount, {}),
    ).rejects.toThrow();
    expect(authState.deletedUsers).toEqual([]);
  });

  it("removes the member's content, keeps other members' content and deletes the auth user", async () => {
    const ids = await seed();

    await as(alice, () =>
      t.action(api.auth.accountDeletion.deleteMyAccount, {}),
    );

    await t.run(async (ctx) => {
      expect(await ctx.db.get(ids.aliceCommunity)).toBeNull();
      expect(await ctx.db.get(ids.alicePost)).toBeNull();
      // Bob's comment and like on Alice's post went with the post.
      expect(
        await ctx.db
          .query("postComments")
          .withIndex("by_postId", (q) => q.eq("postId", ids.alicePost))
          .collect(),
      ).toEqual([]);

      const bobPost = await ctx.db.get(ids.bobPost);
      expect(bobPost?.likesCount).toBe(0);
      expect(await ctx.db.get(ids.bobCommunity)).not.toBeNull();

      const tables = [
        ["postLikes", "by_userId", "userId"],
        ["postComments", "by_authorId", "authorId"],
        ["communityMembers", "by_userId", "userId"],
        ["posts", "by_authorId", "authorId"],
        ["communities", "by_authorId", "authorId"],
      ] as const;
      for (const [table, index, field] of tables) {
        const rows = await ctx.db
          .query(table)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .withIndex(index as any, (q: any) => q.eq(field, "alice"))
          .collect();
        expect(rows, table).toEqual([]);
      }

      const bobMemberships = await ctx.db
        .query("communityMembers")
        .withIndex("by_userId", (q) => q.eq("userId", "bob"))
        .collect();
      expect(bobMemberships).toHaveLength(1);

      const reports = await ctx.db.query("reports").collect();
      expect(reports).toHaveLength(1);
      expect(reports[0]?.reporterId).toBe(DELETED_REPORTER_ID);
      expect(reports[0]?.reporterName).toBeUndefined();
    });

    const deletedKeys = r2Mock.deleteObject.mock.calls.map((call) => call[1]);
    expect(deletedKeys).toEqual(
      expect.arrayContaining(["profile/alice.webp", "cv/alice.pdf"]),
    );
    expect(deletedKeys).not.toContain("https://images.example.com/cover.jpg");
    expect(authState.deletedUsers).toEqual(["alice"]);
  });

  it("refuses to delete the last administrator", async () => {
    const admin = member("admin", { role: "admin" });
    await as(admin, () =>
      t.mutation(api.posts.mutations.createPost, {
        title: "Admin Post",
        content: "Written by the admin",
      }),
    );

    await expect(
      as(admin, () => t.action(api.auth.accountDeletion.deleteMyAccount, {})),
    ).rejects.toThrow("The last administrator cannot be demoted or deleted.");

    expect(authState.deletedUsers).toEqual([]);
    const posts = await t.run((ctx) => ctx.db.query("posts").collect());
    expect(posts).toHaveLength(1);
  });

  it("lets an administrator leave while another administrator remains", async () => {
    authState.administrators = 2;
    const admin = member("admin", { role: "admin" });

    await as(admin, () =>
      t.action(api.auth.accountDeletion.deleteMyAccount, {}),
    );

    expect(authState.deletedUsers).toEqual(["admin"]);
  });
});
