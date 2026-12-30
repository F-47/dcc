import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TRepositoryAccount } from "@deveye/shared";
import { createAccount, createGlobalDefault, createRemote, createRepository, keyOf } from "../git-account.test-data";
import { buildSshActions } from "./ssh-actions";
import type { TGitAccountSelection } from "./use-git-account-selection";

const alice = createAccount("alice", { hasSshKey: false });
const bob = createAccount("bob", { hasSshKey: false });
const accounts = [alice, bob];
const globalDefault = createGlobalDefault(alice);

const select = vi.fn();
const switchTo = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
});

function build(repository: TRepositoryAccount) {
  return buildSshActions({
    repository,
    accounts,
    globalDefault,
    selection: { select } as unknown as TGitAccountSelection,
    remoteSwitch: { switchTo, isPending: false },
  });
}

const selectedBob = (remotes = [createRemote({ auth: "account" })]) =>
  createRepository({ account: keyOf(bob), remotes });

describe("buildSshActions", () => {
  it("offers nothing when the project has neither a selected nor a default account", () => {
    expect(build(createRepository({ isLocal: true }))).toBeNull();
  });

  it("uses the selected account and its remotes as they are", () => {
    const repository = selectedBob();

    const actions = build(repository);

    expect(actions?.account).toBe(bob);
    expect(actions?.remotes).toBe(repository.remotes);
    expect(actions?.canSetUp).toBe(true);
  });

  it("switches a remote of the selected account directly", () => {
    build(selectedBob())?.switchRemote("origin", "ssh");

    expect(switchTo).toHaveBeenCalledWith("origin", "ssh");
    expect(select).not.toHaveBeenCalled();
  });

  it("uses the global default's account as if it were selected", () => {
    const actions = build(createRepository());

    expect(actions?.account).toBe(alice);
    expect(actions?.remotes).toEqual([createRemote({ auth: "account" })]);
  });

  it("selects the global default's account before switching", () => {
    build(createRepository())?.switchRemote("origin", "ssh");

    expect(switchTo).not.toHaveBeenCalled();
    expect(select).toHaveBeenCalledWith(alice, expect.any(Function));

    const afterSelect = select.mock.calls[0][1];
    afterSelect();

    expect(switchTo).toHaveBeenCalledWith("origin", "ssh");
  });

  describe("once a new key connects", () => {
    it("selects the account when an SSH remote was waiting for it", () => {
      build(selectedBob([createRemote({ protocol: "ssh", auth: "ssh-key" })]))?.handleConnected();

      expect(select).toHaveBeenCalledWith(bob);
      expect(switchTo).not.toHaveBeenCalled();
    });

    it("moves the HTTPS remote over to SSH", () => {
      build(selectedBob())?.handleConnected();

      expect(switchTo).toHaveBeenCalledWith("origin", "ssh");
    });

    it("does nothing when no remote can use the key", () => {
      build(selectedBob([createRemote({ auth: "url" })]))?.handleConnected();

      expect(select).not.toHaveBeenCalled();
      expect(switchTo).not.toHaveBeenCalled();
    });
  });
});
