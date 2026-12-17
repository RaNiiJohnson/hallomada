/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { modules } from "../test.setup";

vi.mock("../posts/publicAuthorSlug", () => ({
  getPublicAuthorSlug: vi.fn(async () => "author-slug"),
}));

vi.mock("../notifications/admin", () => ({
  notifyAdministratorsOfPendingPublication: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  actor: {
    _id: "owner-1",
    id: "owner-1",
    name: "Owner",
    role: "user" as "user" | "admin",
    userType: "seeker",
  },
}));

vi.mock("../auth/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../auth/auth")>();
  return {
    ...actual,
    requireAuth: vi.fn(async () => ({ user: authState.actor })),
    requireAdmin: vi.fn(async () => {
      if (authState.actor.role !== "admin") {
        throw new Error("Admin access required");
      }
      return { user: authState.actor };
    }),
    authComponent: {
      ...actual.authComponent,
      safeGetAuthUser: vi.fn(async () => authState.actor),
    },
  };
});

const DAY = 24 * 60 * 60 * 1000;

function rental() {
  const now = Date.now();
  return {
    title: "Chambre à Berlin",
    propertyType: "room" as "room" | "apartment" | "house" | "studio" | "shared",
    listingMode: "rent" as "rent" | "sale",
    acceptsRentalFile: false,
    city: "Berlin",
    price: 550,
    area: 14,
    pets: false,
    images: [],
    description: "Une chambre dans une colocation calme.",
    extras: [],
    availableFrom: now + 7 * DAY,
    contact: { email: "owner@example.com" },
  };
}

function sublet() {
  const base = rental();
  return {
    ...base,
    rentalKind: "sublet" as const,
    availableUntil: base.availableFrom + 60 * DAY,
    landlordConsent: true,
  };
}

describe("listing rental kinds", () => {
  let t: ReturnType<typeof convexTest>;

  beforeEach(() => {
    authState.actor._id = "owner-1";
    authState.actor.id = "owner-1";
    authState.actor.role = "user";
    t = convexTest(schema, modules);
  });

  const create = (args: Record<string, unknown>) =>
    t.mutation(
      api.listings.mutations.createListing,
      args as Parameters<typeof t.mutation<typeof api.listings.mutations.createListing>>[1],
    );
  const get = (id: Id<"RealestateListing">) => t.run((ctx) => ctx.db.get(id));
  const setActive = (id: Id<"RealestateListing">) =>
    t.run((ctx) => ctx.db.patch(id, { status: "active" }));

  it("stores a regular rental by default", async () => {
    const id = await create(rental());
    const listing = await get(id);
    expect(listing?.rentalKind).toBe("regular");
    expect(listing?.availableUntil).toBeUndefined();
    expect(listing?.landlordConsent).toBeUndefined();
  });

  it("requires a sublet end date after the availability date", async () => {
    await expect(create({ ...sublet(), availableUntil: undefined })).rejects.toThrow(
      "A sublet needs an end date",
    );

    const base = sublet();
    await expect(
      create({ ...base, availableUntil: base.availableFrom }),
    ).rejects.toThrow("The end date must be after the availability date");

    const id = await create(base);
    expect((await get(id))?.availableUntil).toBe(base.availableUntil);
  });

  it("refuses an end date that has already passed", async () => {
    await expect(
      create({
        ...sublet(),
        availableFrom: Date.now() - 30 * DAY,
        availableUntil: Date.now() - 2 * DAY,
      }),
    ).rejects.toThrow("The end date has already passed");
  });

  it("requires the landlord's agreement for a successor or a sublet", async () => {
    await expect(
      create({ ...rental(), rentalKind: "successor" }),
    ).rejects.toThrow("The landlord's agreement is required");
    await expect(
      create({ ...sublet(), landlordConsent: false }),
    ).rejects.toThrow("The landlord's agreement is required");

    const id = await create({
      ...rental(),
      rentalKind: "successor",
      landlordConsent: true,
    });
    const listing = await get(id);
    expect(listing?.rentalKind).toBe("successor");
    expect(listing?.landlordConsent).toBe(true);
  });

  it("refuses rental-only fields that do not apply", async () => {
    const sale = {
      ...rental(),
      propertyType: "house" as const,
      listingMode: "sale" as const,
      acceptsRentalFile: undefined,
      bedrooms: 3,
      bathrooms: 1,
      floor: 0,
    };
    await expect(create({ ...sale, rentalKind: "regular" })).rejects.toThrow(
      "rentalKind does not apply",
    );
    await expect(
      create({ ...sale, availableUntil: Date.now() + 30 * DAY }),
    ).rejects.toThrow("availableUntil does not apply");
    await expect(create({ ...sale, landlordConsent: true })).rejects.toThrow(
      "landlordConsent does not apply",
    );
    await expect(
      create({ ...rental(), availableUntil: Date.now() + 30 * DAY }),
    ).rejects.toThrow("availableUntil does not apply");
    await expect(
      create({ ...rental(), landlordConsent: true }),
    ).rejects.toThrow("landlordConsent does not apply");

    const saleId = await create(sale);
    expect((await get(saleId))?.rentalKind).toBeUndefined();
  });

  it("requires whole-home details for apartments, houses and studios only", async () => {
    for (const propertyType of ["apartment", "house", "studio"] as const) {
      await expect(create({ ...rental(), propertyType })).rejects.toThrow(
        "Bedrooms, bathrooms and floor are required",
      );
      await expect(
        create({ ...rental(), propertyType, bedrooms: 2, bathrooms: 1 }),
      ).rejects.toThrow("Bedrooms, bathrooms and floor are required");
    }

    const roomId = await create({ ...rental(), flatmates: 2 });
    const sharedId = await create({ ...rental(), propertyType: "shared" });
    expect((await get(roomId))?.flatmates).toBe(2);
    expect((await get(roomId))?.bedrooms).toBeUndefined();
    expect((await get(sharedId))?.floor).toBeUndefined();
  });

  it("keeps flatmates to rooms and shared flats", async () => {
    await expect(
      create({
        ...rental(),
        propertyType: "apartment",
        bedrooms: 2,
        bathrooms: 1,
        floor: 3,
        flatmates: 1,
      }),
    ).rejects.toThrow("flatmates does not apply");
    await expect(create({ ...rental(), flatmates: 1.5 })).rejects.toThrow(
      "Flatmates must be a whole number",
    );
  });

  it("applies the rules to the listing as it will be saved", async () => {
    const roomId = await create({ ...rental(), flatmates: 2 });

    // Becoming an apartment needs the whole-home details, and drops flatmates.
    await expect(
      t.mutation(api.listings.mutations.updateListing, {
        listingId: roomId,
        patch: { propertyType: "apartment" },
      }),
    ).rejects.toThrow("Bedrooms, bathrooms and floor are required");
    await t.mutation(api.listings.mutations.updateListing, {
      listingId: roomId,
      patch: { propertyType: "apartment", bedrooms: 2, bathrooms: 1, floor: 3 },
    });
    expect((await get(roomId))?.flatmates).toBeUndefined();

    // An apartment cannot lose its details; a room can.
    await expect(
      t.mutation(api.listings.mutations.updateListing, {
        listingId: roomId,
        patch: { bedrooms: null },
      }),
    ).rejects.toThrow("Bedrooms, bathrooms and floor are required");
    await t.mutation(api.listings.mutations.updateListing, {
      listingId: roomId,
      patch: { propertyType: "room", bedrooms: null, bathrooms: null, floor: null },
    });
    const room = await get(roomId);
    expect(room?.bedrooms).toBeUndefined();
    expect(room?.floor).toBeUndefined();

    // Turning a regular rental into a sublet needs the end date and consent.
    await expect(
      t.mutation(api.listings.mutations.updateListing, {
        listingId: roomId,
        patch: { rentalKind: "sublet" },
      }),
    ).rejects.toThrow("A sublet needs an end date");
  });

  it("clears rental-only fields when a sublet changes kind or mode", async () => {
    const subletId = await create(sublet());

    await t.mutation(api.listings.mutations.updateListing, {
      listingId: subletId,
      patch: { rentalKind: "successor" },
    });
    let listing = await get(subletId);
    expect(listing?.rentalKind).toBe("successor");
    expect(listing?.availableUntil).toBeUndefined();
    expect(listing?.landlordConsent).toBe(true);

    await t.mutation(api.listings.mutations.updateListing, {
      listingId: subletId,
      patch: { listingMode: "sale" },
    });
    listing = await get(subletId);
    expect(listing?.rentalKind).toBeUndefined();
    expect(listing?.landlordConsent).toBeUndefined();
    expect(listing?.acceptsRentalFile).toBeUndefined();

    await expect(
      t.mutation(api.listings.mutations.updateListing, {
        listingId: subletId,
        patch: { rentalKind: "regular" },
      }),
    ).rejects.toThrow("rentalKind does not apply");
  });

  it("filters by rental kind, counting older rentals as regular", async () => {
    const regularId = await create(rental());
    const successorId = await create({
      ...rental(),
      rentalKind: "successor",
      landlordConsent: true,
    });
    const subletId = await create(sublet());
    const legacyId = await create(rental());
    await t.run((ctx) => ctx.db.patch(legacyId, { rentalKind: undefined }));
    const saleId = await create({
      ...rental(),
      propertyType: "studio",
      listingMode: "sale",
      acceptsRentalFile: undefined,
      bedrooms: 1,
      bathrooms: 1,
      floor: 2,
    });
    for (const id of [regularId, successorId, subletId, legacyId, saleId]) {
      await setActive(id);
    }

    const idsFor = async (rentalKind: "regular" | "successor" | "sublet") => {
      const result = await t.query(api.listings.queries.getListing, {
        paginationOpts: { numItems: 20, cursor: null },
        rentalKind,
      });
      return result.page.map((listing) => listing._id).sort();
    };

    expect(await idsFor("regular")).toEqual([regularId, legacyId].sort());
    expect(await idsFor("successor")).toEqual([successorId]);
    expect(await idsFor("sublet")).toEqual([subletId]);
  });

  it("closes online sublets after their last day, and nothing else", async () => {
    const endedId = await create(sublet());
    const pendingEndedId = await create(sublet());
    const runningId = await create(sublet());
    const regularId = await create(rental());
    for (const id of [endedId, runningId, regularId]) await setActive(id);
    await t.run(async (ctx) => {
      // Ended two days ago.
      for (const id of [endedId, pendingEndedId]) {
        await ctx.db.patch(id, {
          availableFrom: Date.now() - 60 * DAY,
          availableUntil: Date.now() - 2 * DAY,
        });
      }
      // The last day is today: still online.
      await ctx.db.patch(runningId, {
        availableFrom: Date.now() - 60 * DAY,
        availableUntil: Date.now() - 2 * 60 * 60 * 1000,
      });
    });

    await t.mutation(internal.listings.mutations.closeEndedSublets, {});

    expect((await get(endedId))?.status).toBe("closed");
    expect((await get(pendingEndedId))?.status).toBe("pending");
    expect((await get(runningId))?.status).toBe("active");
    expect((await get(regularId))?.status).toBe("active");
  });

  it("only reopens or resubmits an ended sublet after its end date moves forward", async () => {
    const id = await create(sublet());
    await setActive(id);
    await t.run((ctx) =>
      ctx.db.patch(id, {
        status: "closed",
        availableFrom: Date.now() - 60 * DAY,
        availableUntil: Date.now() - 2 * DAY,
      }),
    );

    await expect(
      t.mutation(api.listings.mutations.setListingStatus, {
        listingId: id,
        status: "active",
      }),
    ).rejects.toThrow("This sublet has ended");
    await t.run((ctx) => ctx.db.patch(id, { status: "archived" }));
    await expect(
      t.mutation(api.listings.mutations.setListingStatus, {
        listingId: id,
        status: "pending",
      }),
    ).rejects.toThrow("This sublet has ended");
    await t.run((ctx) => ctx.db.patch(id, { status: "closed" }));
    await expect(
      t.mutation(api.listings.mutations.updateListing, {
        listingId: id,
        patch: { title: "Toujours disponible" },
      }),
    ).rejects.toThrow("The end date has already passed");

    await t.mutation(api.listings.mutations.updateListing, {
      listingId: id,
      patch: {
        availableFrom: Date.now() + DAY,
        availableUntil: Date.now() + 30 * DAY,
      },
    });
    // A new end date goes back through moderation.
    expect((await get(id))?.status).toBe("pending");
  });

  it("stops an administrator from approving a sublet that ended while pending", async () => {
    const id = await create(sublet());
    await t.run((ctx) =>
      ctx.db.patch(id, {
        availableFrom: Date.now() - 60 * DAY,
        availableUntil: Date.now() - 2 * DAY,
      }),
    );
    authState.actor.role = "admin";
    authState.actor._id = "admin-1";
    authState.actor.id = "admin-1";

    await expect(
      t.mutation(api.publicationModeration.decide, {
        resource: { type: "listing", id },
        decision: "approved",
      }),
    ).rejects.toThrow("This sublet has already ended");
  });
});
