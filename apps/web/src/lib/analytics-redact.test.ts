// @vitest-environment node

import { describe, expect, it } from "vitest";
import { redactSensitiveUrl, redactSensitiveValues } from "./analytics-redact";

describe("analytics redaction", () => {
  it("hides the dossier token in paths and full URLs", () => {
    expect(redactSensitiveUrl("/de/dossier/abc123XYZ")).toBe("/de/dossier/[token]");
    expect(redactSensitiveUrl("https://www.hallomada.de/fr/dossier/abc123?x=1#top")).toBe(
      "https://www.hallomada.de/fr/dossier/[token]?x=1#top",
    );
  });

  it("hides token query parameters", () => {
    expect(redactSensitiveUrl("https://x.convex.site/application-cv?t=secret&a=1")).toBe(
      "https://x.convex.site/application-cv?t=[token]&a=1",
    );
  });

  it("leaves other URLs alone", () => {
    expect(redactSensitiveUrl("/fr/listing/chambre-berlin_ab12?type=rent")).toBe(
      "/fr/listing/chambre-berlin_ab12?type=rent",
    );
  });

  it("redacts nested event properties", () => {
    const event = {
      $current_url: "https://www.hallomada.de/de/dossier/abc",
      $pathname: "/de/dossier/abc",
      $set_once: { $initial_current_url: "https://www.hallomada.de/de/dossier/abc" },
      list: [{ url: "/dossier/abc" }],
      count: 2,
    };
    expect(redactSensitiveValues(event)).toEqual({
      $current_url: "https://www.hallomada.de/de/dossier/[token]",
      $pathname: "/de/dossier/[token]",
      $set_once: { $initial_current_url: "https://www.hallomada.de/de/dossier/[token]" },
      list: [{ url: "/dossier/[token]" }],
      count: 2,
    });
  });
});
