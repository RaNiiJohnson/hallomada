// @vitest-environment node

import { describe, expect, it } from "vitest";

import { isPlainEmail, mailtoHref } from "./email";

describe("isPlainEmail", () => {
  it("accepts ordinary addresses", () => {
    expect(isPlainEmail("owner@example.com")).toBe(true);
    expect(isPlainEmail("jean.dupont+annonces@mail.example.fr")).toBe(true);
    expect(isPlainEmail("o'brien@example.de")).toBe(true);
  });

  it("rejects addresses that would add mailto parameters or recipients", () => {
    expect(isPlainEmail("owner@example.com?subject=Urgent")).toBe(false);
    expect(isPlainEmail("owner@example.com?bcc=x%40y.z")).toBe(false);
    expect(isPlainEmail("owner@example.com&body=hi")).toBe(false);
    expect(isPlainEmail("a@b.c,d@e.f")).toBe(false);
    expect(isPlainEmail("a@b.c;d@e.f")).toBe(false);
    expect(isPlainEmail("owner@example.com#x")).toBe(false);
    expect(isPlainEmail("Name <owner@example.com>")).toBe(false);
  });

  it("rejects malformed addresses", () => {
    expect(isPlainEmail("")).toBe(false);
    expect(isPlainEmail("owner")).toBe(false);
    expect(isPlainEmail("owner@example")).toBe(false);
    expect(isPlainEmail("own er@example.com")).toBe(false);
    expect(isPlainEmail("a@b@c.d")).toBe(false);
  });
});

describe("mailtoHref", () => {
  it("links plain addresses", () => {
    expect(mailtoHref(" owner@example.com ")).toBe("mailto:owner@example.com");
  });

  it("gives no link for missing or unsafe addresses", () => {
    expect(mailtoHref(undefined)).toBeNull();
    expect(mailtoHref(null)).toBeNull();
    expect(mailtoHref("owner@example.com?body=Cliquez")).toBeNull();
  });
});
