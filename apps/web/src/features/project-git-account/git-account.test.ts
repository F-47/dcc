import { describe, expect, it } from "vitest";
import {
  canPushWithoutSelecting,
  canSetUpSsh,
  describeCurrentAccount,
  describeOwnSettings,
  describeRepository,
  findGlobalAccount,
  findMatchingAccount,
  findSwitchableRemotes,
  findUsableAccounts,
  remotesAfterSelecting,
} from "./git-account";
import { createAccount, createGlobalDefault, createRemote, createRepository, keyOf } from "./git-account.test-data";

const alice = createAccount("alice");
const bob = createAccount("bob", { hasSshKey: false });
const globalDefault = createGlobalDefault(alice);

describe("findUsableAccounts", () => {
  it("leaves out signed-out accounts", () => {
    const signedOut = createAccount("old", { sources: [] });

    expect(findUsableAccounts([alice, signedOut], [])).toEqual([alice]);
  });

  it("keeps every account when the project has no remotes", () => {
    const carol = createAccount("carol", { host: "gitlab.com" });

    expect(findUsableAccounts([alice, carol], [])).toEqual([alice, carol]);
  });

  it("keeps only accounts on a remote's host", () => {
    const carol = createAccount("carol", { host: "gitlab.com" });

    expect(findUsableAccounts([alice, carol], [createRemote()])).toEqual([alice]);
  });

  it("matches an SSH remote to an account on a host with a port", () => {
    const corp = createAccount("dev", { host: "git.corp:8443" });
    const sshRemote = createRemote({ protocol: "ssh", host: "git.corp", urlHost: "git.corp" });

    expect(findUsableAccounts([corp], [sshRemote])).toEqual([corp]);
  });
});

describe("canPushWithoutSelecting", () => {
  it("is true when no remote needs a login", () => {
    const repository = createRepository({ remotes: [createRemote({ auth: "ssh-key" })] });

    expect(canPushWithoutSelecting(bob, repository, globalDefault)).toBe(true);
  });

  it("is true for the machine's login", () => {
    expect(canPushWithoutSelecting(alice, createRepository(), globalDefault)).toBe(true);
  });

  it("is false for another account", () => {
    expect(canPushWithoutSelecting(bob, createRepository(), globalDefault)).toBe(false);
  });

  it("is false when the project has its own login settings", () => {
    expect(canPushWithoutSelecting(alice, createRepository({ hasCustomLogin: true }), globalDefault)).toBe(false);
  });
});

describe("findMatchingAccount", () => {
  const ownIdentity = createRepository({ isLocal: true, name: "Bob", email: "BOB@example.com" });

  it("finds the account with the project's identity, ignoring email case", () => {
    expect(findMatchingAccount([alice, bob], ownIdentity)).toBe(bob);
  });

  it("is null when the project uses the global config", () => {
    expect(findMatchingAccount([alice, bob], { ...ownIdentity, isLocal: false })).toBeNull();
  });

  it("is null once an account is selected", () => {
    expect(findMatchingAccount([alice, bob], { ...ownIdentity, account: keyOf(alice) })).toBeNull();
  });

  it("is null when two accounts share the identity", () => {
    const twin = createAccount("bob", { host: "gitlab.com" });

    expect(findMatchingAccount([bob, twin], { ...ownIdentity, remotes: [] })).toBeNull();
  });
});

describe("findGlobalAccount", () => {
  it("finds the account behind the global default", () => {
    expect(findGlobalAccount([alice, bob], createRepository(), globalDefault)).toBe(alice);
  });

  it("is null when that account cannot push here", () => {
    const repository = createRepository({ hasCustomLogin: true });

    expect(findGlobalAccount([alice, bob], repository, globalDefault)).toBeNull();
  });

  it("is null without a global default", () => {
    expect(findGlobalAccount([alice, bob], createRepository(), undefined)).toBeNull();
  });
});

describe("describeOwnSettings", () => {
  it.each([
    [{ account: keyOf(alice) }, "Previous project settings"],
    [{ isLocal: true }, "Other name and email"],
    [{ hasCustomConfig: true }, "Other Git settings"],
  ])("describes %j", (overrides, label) => {
    expect(describeOwnSettings(createRepository(overrides))).toBe(label);
  });
});

describe("describeCurrentAccount", () => {
  it("names the selected account", () => {
    const repository = createRepository({ account: keyOf(bob) });

    expect(describeCurrentAccount(repository, [alice, bob], globalDefault)).toBe("bob");
  });

  it("names the global default's account", () => {
    expect(describeCurrentAccount(createRepository(), [alice, bob], globalDefault)).toBe("alice (default)");
  });

  it("falls back to the global default without an account", () => {
    expect(describeCurrentAccount(createRepository(), [bob], globalDefault)).toBe("Global default");
  });

  it("names the account matching the project's own identity", () => {
    const repository = createRepository({ isLocal: true, name: "Bob", email: "bob@example.com" });

    expect(describeCurrentAccount(repository, [alice, bob], globalDefault)).toBe("bob");
  });

  it("describes own settings that match no account", () => {
    const repository = createRepository({ isLocal: true, name: "Someone", email: "someone@example.com" });

    expect(describeCurrentAccount(repository, [alice, bob], globalDefault)).toBe("Other name and email");
  });
});

describe("describeRepository", () => {
  const noRemotes = { remotes: [] };

  it("says nothing when all is well", () => {
    const repository = createRepository({ state: "active", remotes: [createRemote({ auth: "account" })] });

    expect(describeRepository(repository, alice)).toEqual([]);
  });

  it("asks to select the account again when it is unknown", () => {
    expect(describeRepository(createRepository({ state: "changed", ...noRemotes }), undefined)).toEqual([
      "This project's Git settings no longer match its account. Select it again to apply them.",
    ]);
  });

  it("explains a login change", () => {
    const repository = createRepository({ state: "changed", name: "Bob", email: "bob@example.com", ...noRemotes });

    expect(describeRepository(repository, bob)).toEqual([
      "This project's login settings no longer match bob. Select it again to apply them.",
    ]);
  });

  it("explains an identity change", () => {
    const repository = createRepository({ state: "changed", name: "Old", email: "old@example.com", ...noRemotes });

    expect(describeRepository(repository, bob)).toEqual([
      "bob now commits as Bob · bob@example.com. Select it again to use that here.",
    ]);
  });

  it("warns about a signed-out account", () => {
    expect(describeRepository(createRepository({ state: "signed-out", ...noRemotes }), bob)).toEqual([
      "This account is signed out on this device. Sign in again to push and pull.",
    ]);
  });

  it("explains remotes that do not use the account, once each", () => {
    const repository = createRepository({
      remotes: [
        createRemote({ auth: "url" }),
        createRemote({ auth: "url" }),
        createRemote({ name: "mirror", protocol: "http", auth: "insecure" }),
        createRemote({ name: "gitlab", host: "gitlab.com", urlHost: "gitlab.com" }),
      ],
    });

    expect(describeRepository(repository, bob)).toEqual([
      "The URL of origin contains its own login, which Git uses instead of an account.",
      "mirror uses plain http, so DevEye doesn't send a login over it. Use https instead.",
      "gitlab is on gitlab.com, so bob isn't used for it.",
    ]);
  });

  it("asks for an SSH key when an SSH remote needs one", () => {
    const repository = createRepository({ remotes: [createRemote({ protocol: "ssh", auth: "ssh-key" })] });

    expect(describeRepository(repository, bob)).toEqual(["origin uses SSH. Set up SSH for bob to push as it."]);
    expect(describeRepository(repository, alice)).toEqual([
      "origin uses SSH, so your own SSH settings decide who pushes.",
    ]);
  });
});

describe("findSwitchableRemotes", () => {
  it("lists remotes that can switch protocol, each name once", () => {
    const remotes = [
      createRemote({ auth: "account" }),
      createRemote({ auth: "account" }),
      createRemote({ name: "upstream", protocol: "ssh", auth: "account" }),
      createRemote({ name: "pinned", auth: "url" }),
    ];

    expect(findSwitchableRemotes(keyOf(bob), remotes)).toEqual({ toSsh: ["origin"], toHttps: ["upstream"] });
  });
});

describe("remotesAfterSelecting", () => {
  it("hands the account's HTTPS remotes to it and leaves the rest", () => {
    const own = createRemote();
    const otherHost = createRemote({ host: "gitlab.com", urlHost: "gitlab.com" });
    const ssh = createRemote({ protocol: "ssh", auth: "ssh-key" });

    expect(remotesAfterSelecting(keyOf(bob), [own, otherHost, ssh])).toEqual([
      { ...own, auth: "account" },
      otherHost,
      ssh,
    ]);
  });
});

describe("canSetUpSsh", () => {
  it("is true for an HTTPS remote the account pushes to", () => {
    expect(canSetUpSsh(bob, [createRemote({ auth: "account" })])).toBe(true);
  });

  it("is true for an SSH remote waiting for a key", () => {
    expect(canSetUpSsh(bob, [createRemote({ protocol: "ssh", auth: "ssh-key" })])).toBe(true);
  });

  it("is false once the account has a key", () => {
    expect(canSetUpSsh(alice, [createRemote({ auth: "account" })])).toBe(false);
  });

  it("is false for an SSH alias", () => {
    expect(canSetUpSsh(bob, [createRemote({ protocol: "ssh", urlHost: "github-work", auth: "ssh-key" })])).toBe(false);
  });
});
