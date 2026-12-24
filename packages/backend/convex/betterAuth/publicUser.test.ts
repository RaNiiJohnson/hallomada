import { describe, expect, it } from "vitest";
import type { Doc } from "./_generated/dataModel";
import { projectPublicUser } from "./publicUser";

const user = {
  _id: "user_1",
  _creationTime: 1,
  name: "Ada",
  email: "ada@example.com",
  emailVerified: true,
  createdAt: 1,
  updatedAt: 1,
  slug: "ada",
  headline: "Engineer",
  bio: "Private biography",
  showPhone: true,
  cv: "cv/private-key.pdf",
  banned: true,
  banReason: "internal",
  banExpires: 123,
} as Doc<"user">;

describe("public user projection", () => {
  it("never exposes Better Auth, moderation, phone or CV internals", () => {
    const result = projectPublicUser(user);

    expect(result.email).toBeUndefined();
    expect(result).not.toHaveProperty("cv");
    expect(result).not.toHaveProperty("banned");
    expect(result).not.toHaveProperty("banReason");
    expect(result).not.toHaveProperty("banExpires");
    expect(result).not.toHaveProperty("emailVerified");
    expect(result).not.toHaveProperty("showPhone");
  });

  it("shows the full profile to everyone, whatever the old flags say", () => {
    const result = projectPublicUser({
      ...user,
      isPublic: false,
      showEmail: true,
      city: "Berlin",
      skills: ["React"],
    });

    expect(result).toMatchObject({
      name: "Ada",
      city: "Berlin",
      headline: "Engineer",
      bio: "Private biography",
      skills: ["React"],
      isPublic: true,
    });
    expect(result.email).toBeUndefined();
    expect(result).not.toHaveProperty("hasCv");
  });

  it("shows the avatar and the cover to visitors", () => {
    const result = projectPublicUser({
      ...user,
      image: "profile/avatar.jpg",
      coverImage: "cover/cover.jpg",
    });

    expect(result).toMatchObject({
      image: "profile/avatar.jpg",
      coverImage: "cover/cover.jpg",
    });
  });

  it("returns editable profile data to the owner without revealing the CV key", () => {
    const result = projectPublicUser(user, { viewerId: "user_1" });

    expect(result?.email).toBe("ada@example.com");
    expect(result?.hasCv).toBe(true);
    expect(result).not.toHaveProperty("cv");
  });

  describe("badges and contacts", () => {
    const member = {
      ...user,
      badges: ["family_hiring", "apartment_available"],
      contactWhatsapp: "+4915123456789",
      contactLinkedin: "https://www.linkedin.com/in/ada",
    } as Doc<"user">;

    it("shows badges to everyone but contacts only to signed-in members", () => {
      const anonymous = projectPublicUser(member);
      expect(anonymous?.badges).toEqual(["family_hiring", "apartment_available"]);
      expect(anonymous?.hasContacts).toBe(true);
      expect(anonymous).not.toHaveProperty("contactWhatsapp");
      expect(anonymous).not.toHaveProperty("contactLinkedin");

      const signedIn = projectPublicUser(member, { viewerId: "user_2" });
      expect(signedIn).toMatchObject({
        contactWhatsapp: "+4915123456789",
        contactLinkedin: "https://www.linkedin.com/in/ada",
      });
      expect(signedIn?.email).toBeUndefined();
    });

    it("counts the other link as a contact", () => {
      const other = {
        ...user,
        contactOther: "https://x.com/ada",
      } as Doc<"user">;
      expect(projectPublicUser(other).hasContacts).toBe(true);
      expect(projectPublicUser(other, { viewerId: "user_2" }).contactOther).toBe(
        "https://x.com/ada",
      );
    });

    it("keeps the provider badge of members who only have isServiceProvider", () => {
      const legacy = { ...user, isServiceProvider: true } as Doc<"user">;
      expect(projectPublicUser(legacy)?.badges).toEqual(["service_provider"]);
      expect(projectPublicUser(legacy)?.hasContacts).toBe(false);
    });
  });
});
