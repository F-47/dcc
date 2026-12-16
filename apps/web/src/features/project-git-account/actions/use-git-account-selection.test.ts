import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import { useSelectRepositoryAccount } from "@/services/git/git";
import { createAccount, createRepository } from "../git-account.test-data";
import { useGitAccountSelection } from "./use-git-account-selection";

vi.mock("@/components/ui/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("@/services/git/git", () => ({ useSelectRepositoryAccount: vi.fn() }));

const selectAccount = vi.fn();
const bob = createAccount("bob");
const nameless = createAccount("anon", { name: null });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSelectRepositoryAccount).mockReturnValue({ mutate: selectAccount, isPending: false } as never);
});

function renderSelection(repository = createRepository()) {
  return renderHook(() => useGitAccountSelection("1", repository)).result;
}

function succeed() {
  selectAccount.mockImplementation((_payload, options) => options.onSuccess());
}

describe("useGitAccountSelection", () => {
  it("selects an account right away when nothing is in the way", () => {
    const selection = renderSelection();

    act(() => selection.current.select(bob));

    expect(selectAccount).toHaveBeenCalledWith(
      { host: "github.com", username: "bob", replaceExisting: false },
      expect.anything(),
    );
  });

  it("asks for a commit identity first when the account has none", () => {
    const selection = renderSelection();

    act(() => selection.current.select(nameless));

    expect(selection.current.accountToComplete).toBe(nameless);
    expect(selectAccount).not.toHaveBeenCalled();
  });

  it("asks before replacing the project's own settings", () => {
    const selection = renderSelection(createRepository({ hasCustomConfig: true }));

    act(() => selection.current.select(bob));

    expect(selection.current.accountToConfirm).toBe(bob);
    expect(selectAccount).not.toHaveBeenCalled();

    act(() => selection.current.confirm());

    expect(selectAccount).toHaveBeenCalledWith(expect.objectContaining({ replaceExisting: true }), expect.anything());
  });

  it("runs the follow-up step and confirms once selected", () => {
    succeed();
    const onSelected = vi.fn();
    const selection = renderSelection(createRepository({ hasCustomConfig: true }));

    act(() => selection.current.select(bob, onSelected));
    act(() => selection.current.confirm());

    expect(onSelected).toHaveBeenCalledOnce();
    expect(selection.current.accountToConfirm).toBeNull();
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: "Git account selected", type: "success" }));
  });

  it("keeps the follow-up step while the identity form closes", () => {
    succeed();
    const onSelected = vi.fn();
    const selection = renderSelection();

    act(() => selection.current.select(nameless, onSelected));
    act(() => selection.current.cancelComplete());
    act(() => selection.current.completeIdentity({ ...nameless, name: "Anon" }));

    expect(selection.current.accountToComplete).toBeNull();
    expect(onSelected).toHaveBeenCalledOnce();
  });

  it("drops the follow-up step when the confirmation is cancelled", () => {
    succeed();
    const onSelected = vi.fn();
    const selection = renderSelection(createRepository({ hasCustomConfig: true }));

    act(() => selection.current.select(bob, onSelected));
    act(() => selection.current.cancelConfirm());
    act(() => selection.current.confirm());

    expect(selection.current.accountToConfirm).toBeNull();
    expect(selectAccount).not.toHaveBeenCalled();
    expect(onSelected).not.toHaveBeenCalled();
  });

  it("skips the follow-up step and explains when selecting fails", () => {
    selectAccount.mockImplementation((_payload, options) => options.onError({ status: 500, message: "Locked" }));
    const onSelected = vi.fn();
    const selection = renderSelection();

    act(() => selection.current.select(bob, onSelected));

    expect(onSelected).not.toHaveBeenCalled();
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ description: "Locked", type: "error" }));
  });
});
