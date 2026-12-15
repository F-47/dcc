import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import ConfirmRemoveDialog from "./confirm-remove-dialog";

function renderDialog(props: Partial<ComponentProps<typeof ConfirmRemoveDialog>> = {}) {
  const onOpenChange = vi.fn();
  const onConfirm = vi.fn();

  render(
    <ConfirmRemoveDialog
      open
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
      title="Remove project?"
      body="Its files stay on disk."
      {...props}
    />,
  );

  return { onOpenChange, onConfirm };
}

describe("ConfirmRemoveDialog", () => {
  it("shows the title and body", () => {
    renderDialog();

    const dialog = screen.getByRole("dialog", { name: "Remove project?" });

    expect(dialog).toHaveAccessibleDescription("Its files stay on disk.");
  });

  it("renders nothing while closed", () => {
    renderDialog({ open: false });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("confirms", async () => {
    const { onConfirm, onOpenChange } = renderDialog();

    await userEvent.click(screen.getByRole("button", { name: "Remove" }));

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("closes without confirming", async () => {
    const { onConfirm, onOpenChange } = renderDialog();

    await userEvent.click(screen.getByRole("button", { name: "Keep it" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("uses custom labels", () => {
    renderDialog({ confirmLabel: "Delete key", keepLabel: "Cancel" });

    expect(screen.getByRole("button", { name: "Delete key" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });

  it("blocks a second confirm while removing", async () => {
    const { onConfirm } = renderDialog({ pending: true });

    const confirm = screen.getByRole("button", { name: "Removing…" });
    await userEvent.click(confirm);

    expect(confirm).toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
