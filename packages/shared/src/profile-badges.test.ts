// @vitest-environment node

import { describe, expect, it } from "vitest";

import {
  effectiveProfileBadges,
  isProfileBadge,
  normalizeProfileBadges,
  normalizeProfileContact,
} from "./profile-badges";

describe("profile badges", () => {
  it("recognizes known badges only", () => {
    expect(isProfileBadge("family_hiring")).toBe(true);
    expect(isProfileBadge("admin")).toBe(false);
    expect(isProfileBadge(undefined)).toBe(false);
  });

  it("drops unknown values and duplicates, in display order", () => {
    expect(
      normalizeProfileBadges([
        "apartment_available",
        "unknown",
        "service_provider",
        "apartment_available",
      ]),
    ).toEqual(["service_provider", "apartment_available"]);
    expect(normalizeProfileBadges(undefined)).toEqual([]);
  });

  it("keeps the provider badge of members who only have isServiceProvider", () => {
    expect(effectiveProfileBadges({ isServiceProvider: true })).toEqual([
      "service_provider",
    ]);
    expect(effectiveProfileBadges({ isServiceProvider: false })).toEqual([]);
    expect(
      effectiveProfileBadges({ badges: [], isServiceProvider: true }),
    ).toEqual([]);
    expect(
      effectiveProfileBadges({ badges: ["family_hiring"], isServiceProvider: true }),
    ).toEqual(["family_hiring"]);
  });
});

describe("profile contacts", () => {
  it("normalizes each contact", () => {
    expect(normalizeProfileContact("contactWhatsapp", "0151 2345 6789")).toBe(
      "+4915123456789",
    );
    expect(normalizeProfileContact("contactInstagram", "@rakoto")).toBe(
      "https://www.instagram.com/rakoto",
    );
    expect(normalizeProfileContact("contactLinkedin", "rakoto-andry")).toBe(
      "https://www.linkedin.com/in/rakoto-andry",
    );
    expect(normalizeProfileContact("contactOther", "x.com/rakoto")).toBe(
      "https://x.com/rakoto",
    );
  });

  it("keeps an empty value to clear the field and rejects invalid ones", () => {
    expect(normalizeProfileContact("contactFacebook", "  ")).toBe("");
    expect(normalizeProfileContact("contactWhatsapp", "abc")).toBeNull();
    expect(
      normalizeProfileContact("contactFacebook", "https://evil.com/x"),
    ).toBeNull();
    expect(
      normalizeProfileContact("contactLinkedin", "x".repeat(400)),
    ).toBeNull();
    expect(normalizeProfileContact("contactOther", "pas un lien")).toBeNull();
  });
});
