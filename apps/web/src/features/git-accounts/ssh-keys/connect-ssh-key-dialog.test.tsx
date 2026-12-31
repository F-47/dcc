import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TSshDiscovery, TSshKeyFile } from "@deveye/shared";
import { api } from "@/services/api/axios";
import ConnectSshKeyDialog from "./connect-ssh-key-dialog";

const PATH = "/home/ada/.ssh/id_work";
const FILES: TSshKeyFile[] = [
  { path: PATH, publicKey: "ssh-ed25519 AAAA", fingerprint: "SHA256:a", isGenerated: false, usedBy: [] },
];

const found = (host: string, username: string, isAdded: boolean): TSshDiscovery => ({
  hosts: [host],
  accounts: [{ host, username, isAdded, keys: [{ path: PATH, isUsed: false }] }],
  otherKeys: [],
  failedHosts: [],
});

const answer = (data: unknown) => Promise.resolve({ data: { data } });

describe("ConnectSshKeyDialog", () => {
  const get = vi.spyOn(api, "get");
  const post = vi.spyOn(api, "post");
  const put = vi.spyOn(api, "put");

  const choose = async (site: string) => {
    await userEvent.click(await screen.findByRole("button", { name: "Choose the site of id_work" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: site }));
  };

  beforeEach(() => {
    for (const spy of [get, post, put]) spy.mockReset();
    get.mockImplementation((url) => answer(url === "/git-ssh-keys" ? FILES : ["github.com", "gitlab.com"]));
    put.mockImplementation(() => answer(null));

    render(
      <QueryClientProvider client={new QueryClient()}>
        <ConnectSshKeyDialog identity={{ name: "Ada", email: "ada@example.com" }} isOpen onClose={vi.fn()} />
      </QueryClientProvider>,
    );
  });

  it("adds the account that the chosen site names", async () => {
    post.mockImplementation((url) =>
      answer(
        url === "/git-ssh-keys/discover" ? found("github.com", "ada", false) : { host: "github.com", username: "ada" },
      ),
    );
    await choose("GitHub");

    expect(post.mock.calls[0].slice(0, 2)).toEqual(["/git-ssh-keys/discover", { path: PATH, host: "github.com" }]);

    await userEvent.click(await screen.findByRole("button", { name: "Add ada on github.com" }));
    expect(screen.getByLabelText("Commit email")).toHaveValue("ada@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Add account" }));

    await vi.waitFor(() =>
      expect(put).toHaveBeenCalledWith("/git-ssh-keys/account", { host: "github.com", username: "ada", path: PATH }),
    );
  });

  it("checks a site that was typed and connects a listed account at once", async () => {
    post.mockImplementation(() => answer(found("gitlab.example.com", "ada.l", true)));
    await choose("Another site...");
    await userEvent.type(screen.getByRole("textbox"), "https://gitlab.example.com/team/app");
    await userEvent.click(screen.getByRole("button", { name: "Check" }));

    expect(post.mock.calls[0][1]).toEqual({ path: PATH, host: "gitlab.example.com" });

    await userEvent.click(await screen.findByRole("button", { name: "Use this key for ada.l on gitlab.example.com" }));
    expect(put.mock.calls[0][1]).toEqual({ host: "gitlab.example.com", username: "ada.l", path: PATH });
  });

  it("deletes a key only after a warning", async () => {
    const remove = vi.spyOn(api, "delete").mockImplementation(() => answer(null));
    await userEvent.click(await screen.findByRole("button", { name: "Delete id_work" }));

    expect(screen.getByText(/permanently deleted/)).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Delete key" }));
    expect(remove).toHaveBeenCalledWith("/git-ssh-keys", { params: { path: PATH } });
  });

  it("says when the site doesn't accept the key", async () => {
    post.mockImplementation(() =>
      answer({
        hosts: ["gitlab.com"],
        accounts: [],
        otherKeys: [{ path: PATH, reason: "unknown", host: null }],
        failedHosts: [],
      } satisfies TSshDiscovery),
    );
    await choose("GitLab");

    expect(await screen.findByText(/^gitlab.com doesn't accept this key/)).toBeInTheDocument();
  });
});
