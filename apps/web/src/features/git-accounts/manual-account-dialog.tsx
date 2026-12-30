import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { manualGitAccountSchema, type TGitAccount, type TManualGitAccountPayload } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useAddGitAccount, useUpdateGitAccount } from "@/services/git/git-accounts";

const FIELDS = [
  { name: "host", label: "Git host", placeholder: "gitlab.com" },
  { name: "username", label: "Username", placeholder: "ada" },
  { name: "name", label: "Commit name", placeholder: "Ada Lovelace" },
  { name: "email", label: "Commit email", placeholder: "ada@example.com" },
] as const;

type Props = {
  mode: "add" | "edit";
  account: TGitAccount | null;
  // An account that a site named, so only its commit identity is left to fill in.
  found?: TManualGitAccountPayload | null;
  isOpen: boolean;
  onClose: () => void;
  onAdded?: (account: TGitAccount) => void;
};

function ManualAccountDialog({ mode, account, found = null, isOpen, onClose, onAdded }: Props) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{mode === "edit" ? "Edit Git account" : "Add Git account"}</DialogTitle>
          <DialogDescription>
            {found
              ? "Its commit name and email are applied when you select it for a project, so check that they belong to this account."
              : "For an account DevEye can't detect. Its commit name and email are applied when you select it for a project. This doesn't sign you in: Git asks the credential helper on this computer, so DevEye never needs your password or token."}
          </DialogDescription>
        </DialogHeader>

        {isOpen && <ManualAccountForm account={account} found={found} onClose={onClose} onAdded={onAdded} />}
      </DialogContent>
    </Dialog>
  );
}

function ManualAccountForm({
  account,
  found = null,
  onClose,
  onAdded,
}: Pick<Props, "account" | "found" | "onClose" | "onAdded">) {
  const addMutation = useAddGitAccount();
  const updateMutation = useUpdateGitAccount();
  const isPending = addMutation.isPending || updateMutation.isPending;

  const form = useForm<TManualGitAccountPayload>({
    resolver: zodResolver(manualGitAccountSchema),
    defaultValues: found ?? {
      host: account?.host ?? "",
      username: account?.username ?? "",
      name: account?.name ?? "",
      email: account?.email ?? "",
    },
  });

  const onSubmit = (payload: TManualGitAccountPayload) => {
    const options = {
      onSuccess: (saved: TGitAccount) => {
        const { username, host } = saved;

        if (onAdded) {
          onAdded(saved);
          onClose();
          return;
        }

        toast.add({
          title: account ? "Git account updated" : "Git account added",
          description: account
            ? `${username} on ${host} was saved. Select it again in projects that use it.`
            : `Choose ${username} on ${host} in a project, then check its connection.`,
          type: "success",
        });

        onClose();
      },
      onError: (error: Error) => {
        toast.add({
          title: "Error saving Git account",
          description: describeApiError(error, "Couldn't save the Git account"),
          type: "error",
        });
      },
    };

    if (account) updateMutation.mutate({ account, payload }, options);
    else addMutation.mutate(payload, options);
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <FieldGroup className="gap-4">
        {FIELDS.map(({ name, label, placeholder }) => (
          <Controller
            key={name}
            name={name}
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={name}>{label}</FieldLabel>
                <Input
                  {...field}
                  id={name}
                  type={name === "email" ? "email" : "text"}
                  placeholder={placeholder}
                  readOnly={found !== null && (name === "host" || name === "username")}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        ))}
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={isPending} onClick={onClose}>
          Cancel
        </Button>

        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : account ? "Save" : "Add account"}
        </Button>
      </div>
    </form>
  );
}

export default ManualAccountDialog;
