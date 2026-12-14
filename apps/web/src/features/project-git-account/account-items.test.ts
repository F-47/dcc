import { describe, expect, it } from "vitest";
import { buildAccountItems } from "./account-items";
import { createAccount, createGlobalDefault, createRemote, createRepository, keyOf } from "./git-account.test-data";

const alice = createAccount("alice");
const bob = createAccount("bob", { hasSshKey: false });
const globalDefault = createGlobalDefault(alice);
const accounts = [alice, bob];

describe("buildAccountItems", () => {
  it("shows the global default first when the project follows it", () => {
    const items = buildAccountItems({ repository: createRepository(), accounts, globalDefault });

    expect(items).toEqual([
      {
        account: null,
        label: "alice (default)",
        detail: "Commits as Alice · alice@example.com",
        hint: null,
        isChecked: true,
      },
      {
        account: bob,
        label: "bob",
        detail: "Commits as Bob · bob@example.com",
        hint: "No SSH key yet",
        isChecked: false,
      },
    ]);
  });

  it("checks the selected account and offers to set up SSH", () => {
    const repository = createRepository({
      account: keyOf(bob),
      state: "active",
      isLocal: true,
      name: "Bob",
      email: "bob@example.com",
      remotes: [createRemote({ auth: "account" })],
    });

    const items = buildAccountItems({ repository, accounts, globalDefault });

    expect(items.map(({ label, isChecked, hint }) => ({ label, isChecked, hint }))).toEqual([
      { label: "alice (default)", isChecked: false, hint: null },
      { label: "bob", isChecked: true, hint: "No SSH key yet. Set it up from this menu." },
    ]);
  });

  it("lets the matching account stand for the project's own identity", () => {
    const repository = createRepository({
      isLocal: true,
      hasCustomConfig: true,
      name: "Bob",
      email: "BOB@example.com",
    });

    const items = buildAccountItems({ repository, accounts, globalDefault });

    expect(items).toEqual([
      {
        account: alice,
        label: "alice",
        detail: "Commits as Alice · alice@example.com",
        hint: null,
        isChecked: false,
      },
      {
        account: bob,
        label: "bob",
        detail: "Commits as Bob · BOB@example.com",
        hint: "Set in this project. Select it to set who pushes.",
        isChecked: true,
      },
    ]);
  });

  it("describes own settings that match no account", () => {
    const repository = createRepository({ isLocal: true, name: "Someone", email: "someone@example.com" });

    const [base] = buildAccountItems({ repository, accounts, globalDefault });

    expect(base).toEqual({
      account: null,
      label: "Other name and email",
      detail: "Commits as Someone · someone@example.com",
      hint: null,
      isChecked: true,
    });
  });

  it("names the host when accounts come from several", () => {
    const carol = createAccount("carol", { host: "gitlab.com" });
    const repository = createRepository({ remotes: [] });

    const items = buildAccountItems({ repository, accounts: [alice, bob, carol], globalDefault });

    expect(items.map(({ label }) => label)).toEqual(["alice (default)", "bob on github.com", "carol on gitlab.com"]);
  });
});
