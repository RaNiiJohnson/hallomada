/// <reference types="vite/client" />

import { runToCompletion } from "@convex-dev/migrations";
import migrationsComponent from "@convex-dev/migrations/test";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, components, internal } from "./_generated/api";
import schema from "./schema";
import { modules } from "./test.setup";

describe("retired founder badge", () => {
  it("getFounder always returns null", async () => {
    const t = convexTest(schema, modules);
    await t.run((ctx) =>
      ctx.db.insert("founders", { userId: "user-1", since: 1, number: 1 }),
    );
    expect(await t.query(api.founders.getFounder, { userId: "user-1" })).toBe(
      null,
    );
  });

  it("the migration clears founders and founderProgram", async () => {
    const t = convexTest(schema, modules);
    migrationsComponent.register(t);

    await t.run(async (ctx) => {
      for (let i = 1; i <= 3; i++) {
        await ctx.db.insert("founders", {
          userId: `user-${i}`,
          since: i,
          number: i,
          source: "auto",
        });
      }
      await ctx.db.insert("founderProgram", {
        closesAt: null,
        updatedAt: 1,
        updatedBy: "admin",
      });
      // Unrelated data must stay.
      await ctx.db.insert("planQuotas", {
        plan: "free",
        updatedAt: 1,
        updatedBy: "admin",
      });
    });

    await t.run(async (ctx) => {
      await runToCompletion(
        ctx,
        components.migrations,
        internal.founders.clearFounders,
      );
      await runToCompletion(
        ctx,
        components.migrations,
        internal.founders.clearFounderProgram,
      );
    });

    await t.run(async (ctx) => {
      expect(await ctx.db.query("founders").collect()).toHaveLength(0);
      expect(await ctx.db.query("founderProgram").collect()).toHaveLength(0);
      expect(await ctx.db.query("planQuotas").collect()).toHaveLength(1);
    });
  });
});
