import { describe, expect, it } from "vitest";
import { MANUAL_GIT_SOURCE, type TGitAccount } from "@deveye/shared";
import { findLoginSources, isAddedManually, isGlobalDefault } from "./account-status";

function createAccount(overrides: Partial<TGitAccount> = {}): TGitAccount {
  return {
    host: "github.com",
    username: "bob",
    name: "Bob",
    email: "bob@example.com",
    sources: ["GitHub CLI"],
    hasSshKey: false,
    ...overrides,
  };
}

describe("isGlobalDefault", () => {
  it("matches the global identity, ignoring the email's case there", () => {
    expect(isGlobalDefault(createAccount(), { name: "Bob", email: "Bob@Example.com" })).toBe(true);
  });

  it("does not match another name", () => {
    expect(isGlobalDefault(createAccount(), { name: "Robert", email: "bob@example.com" })).toBe(false);
  });

  it("never matches an account without an identity", () => {
    expect(isGlobalDefault(createAccount({ name: null, email: null }), { name: null, email: null })).toBe(false);
  });

  it("does not match without a global identity", () => {
    expect(isGlobalDefault(createAccount(), undefined)).toBe(false);
  });
});

describe("isAddedManually", () => {
  it("is true for an account added by hand", () => {
    expect(isAddedManually(createAccount({ sources: [MANUAL_GIT_SOURCE] }))).toBe(true);
  });

  it("is false for a detected login", () => {
    expect(isAddedManually(createAccount())).toBe(false);
  });
});

describe("findLoginSources", () => {
  it("lists only the logins DevEye can sign out of", () => {
    const account = createAccount({ sources: ["GitHub CLI", MANUAL_GIT_SOURCE, "Git Credential Manager"] });

    expect(findLoginSources(account)).toEqual(["GitHub CLI", "Git Credential Manager"]);
  });
});
