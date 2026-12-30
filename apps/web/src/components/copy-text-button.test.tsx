import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import CopyTextButton from "./copy-text-button";

vi.mock("@/components/ui/toast", () => ({ toast: { add: vi.fn() } }));

beforeEach(() => {
  vi.mocked(toast.add).mockClear();
});

describe("CopyTextButton", () => {
  it("copies the text and confirms it", async () => {
    const user = userEvent.setup();
    render(<CopyTextButton text="git@github.com:me/deveye.git" copiedTitle="Remote copied" />);

    await user.click(screen.getByRole("button", { name: /git@github\.com/ }));

    await expect(navigator.clipboard.readText()).resolves.toBe("git@github.com:me/deveye.git");
    expect(toast.add).toHaveBeenCalledWith({ title: "Remote copied", type: "success" });
  });

  it("tells the user when copying fails", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("Denied"));
    render(<CopyTextButton text="abc" copiedTitle="Copied" />);

    await user.click(screen.getByRole("button", { name: /abc/ }));

    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: "Couldn't copy", type: "error" }));
  });
});
