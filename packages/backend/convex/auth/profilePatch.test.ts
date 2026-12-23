import { describe, expect, it } from "vitest";
import { normalizeProfilePatch } from "./profilePatch";

describe("profile patch", () => {
  it("keeps known badges and syncs the provider flag", () => {
    expect(
      normalizeProfilePatch(
        { badges: ["apartment_available", "service_provider", "service_provider"] },
        {},
      ),
    ).toEqual({
      badges: ["service_provider", "apartment_available"],
      isServiceProvider: true,
    });
    expect(normalizeProfilePatch({ badges: [] }, { isServiceProvider: true })).toEqual({
      badges: [],
      isServiceProvider: false,
    });
  });

  it("rejects an unknown badge", () => {
    expect(() => normalizeProfilePatch({ badges: ["admin"] }, {})).toThrow(
      /Unknown badge/,
    );
  });

  it("updates the badges when an older app only sends isServiceProvider", () => {
    expect(
      normalizeProfilePatch(
        { isServiceProvider: true },
        { badges: ["family_hiring"] },
      ).badges,
    ).toEqual(["service_provider", "family_hiring"]);
    expect(
      normalizeProfilePatch(
        { isServiceProvider: false },
        { badges: ["service_provider", "family_hiring"] },
      ).badges,
    ).toEqual(["family_hiring"]);
  });

  it("normalizes contacts, clears empty ones and rejects invalid ones", () => {
    expect(
      normalizeProfilePatch(
        {
          contactWhatsapp: "0151 2345 6789",
          contactInstagram: "@ada",
          contactFacebook: "",
        },
        {},
      ),
    ).toEqual({
      contactWhatsapp: "+4915123456789",
      contactInstagram: "https://www.instagram.com/ada",
      contactFacebook: null,
    });
    expect(() =>
      normalizeProfilePatch({ contactLinkedin: "https://evil.com/ada" }, {}),
    ).toThrow(/Invalid contactLinkedin/);
  });

  it("leaves other fields untouched", () => {
    expect(normalizeProfilePatch({ name: "Ada" } as never, {})).toEqual({
      name: "Ada",
    });
  });
});
