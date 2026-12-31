import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TSshDiscovery } from "@deveye/shared";
import { api } from "@/services/api/axios";
import DiscoverSshDialog from "./discover-ssh-dialog";

const DISCOVERY: TSshDiscovery = {
  keyCount: 4,
  hosts: ["github.com", "gitlab.com"],
  accounts: [
    { host: "github.com", username: "ada", isAdded: false, keys: [{ path: "/home/ada/.ssh/id_new", isUsed: false }] },
    { host: "gitlab.com", username: "ada.l", isAdded: true, keys: [{ path: "/home/ada/.ssh/id_lab", isUsed: false }] },
    { host: "gitlab.com", username: "done", isAdded: true, keys: [{ path: "/home/ada/.ssh/id_done", isUsed: true }] },
  ],
  otherKeys: [{ path: "/home/ada/.ssh/id_locked", reason: "passphrase", host: null }],
  failedHosts: [{ host: "git.example.com", state: "unknown-host" }],
};

const answer = (data: unknown) => Promise.resolve({ data: { data } });

describe("DiscoverSshDialog", () => {
  const post = vi.spyOn(api, "post");
  const put = vi.spyOn(api, "put");

  beforeEach(() => {
    post.mockReset();
    put.mockReset();
    post.mockImplementation((url) =>
      answer(url === "/git-ssh-keys/discover" ? DISCOVERY : { host: "github.com", username: "ada" }),
    );
    put.mockImplementation(() => answer(null));

    render(
      <QueryClientProvider client={new QueryClient()}>
        <DiscoverSshDialog identity={{ name: "Ada", email: "ada@example.com" }} isOpen onClose={vi.fn()} />
      </QueryClientProvider>,
    );
  });

  it("contacts the sites only when asked, then explains every key", async () => {
    expect(post).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Try my keys" }));

    expect(await screen.findByText("4 keys checked")).toBeInTheDocument();
    expect(screen.getByText(/ssh-add \/home\/ada\/.ssh\/id_locked/)).toBeInTheDocument();
    expect(screen.getByText(/ssh -T git@git.example.com/)).toBeInTheDocument();
    expect(screen.getAllByText("Already added")).toHaveLength(1);
  });

  it("tries the site that was entered", async () => {
    await userEvent.type(screen.getByLabelText(/company's Git site/), "https://gitlab.example.com/team/app");
    await userEvent.click(screen.getByRole("button", { name: "Try my keys" }));

    expect(post.mock.calls[0].slice(0, 2)).toEqual(["/git-ssh-keys/discover", { host: "gitlab.example.com" }]);
  });

  it("adds a new account with the key that found it", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Try my keys" }));
    await userEvent.click(await screen.findByRole("button", { name: "Add ada on github.com with id_new" }));

    expect(screen.getByLabelText("Username")).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Commit email")).toHaveValue("ada@example.com");

    await userEvent.click(screen.getByRole("button", { name: "Add account" }));

    await vi.waitFor(() =>
      expect(put).toHaveBeenCalledWith("/git-ssh-keys/account", {
        host: "github.com",
        username: "ada",
        path: "/home/ada/.ssh/id_new",
      }),
    );
    expect(await screen.findAllByText("Already added")).toHaveLength(2);
  });

  it("gives an account that is already listed its key without asking more", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Try my keys" }));
    await userEvent.click(await screen.findByRole("button", { name: "Use ada.l on gitlab.com with id_lab" }));

    expect(put).toHaveBeenCalledWith("/git-ssh-keys/account", {
      host: "gitlab.com",
      username: "ada.l",
      path: "/home/ada/.ssh/id_lab",
    });
  });
});
