import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  gitCommitIdentitySchema,
  type TGitAccount,
  type TGitCommitIdentity,
  type TGitIdentityOption,
} from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useGetGitIdentityOptions, useSetGitAccountIdentity } from "@/services/git/git-accounts";

type Props = {
  account: TGitAccount;
  onClose: () => void;
  onSaved?: (account: TGitAccount) => void;
};

function GitIdentityForm({ account, onClose, onSaved }: Props) {
  const { data: options = [], isPending: isLoadingOptions } = useGetGitIdentityOptions(account);
  const setIdentityMutation = useSetGitAccountIdentity();

  const form = useForm<TGitCommitIdentity>({
    resolver: zodResolver(gitCommitIdentitySchema),
    defaultValues: {
      name: account.name ?? "",
      email: account.email ?? "",
    },
  });

  const accountOption = options.find((option) => !option.isFallback);
  const hasAccountOptions = accountOption !== undefined;
  const isPending = setIdentityMutation.isPending;

  // A first identity starts from what the site reports, unless something was typed meanwhile.
  useEffect(() => {
    const { name, email } = form.getValues();

    if (accountOption && !name && !email) form.reset({ name: accountOption.name, email: accountOption.email });
  }, [accountOption, form]);

  const onSubmit = (identity: TGitCommitIdentity) => {
    setIdentityMutation.mutate(
      { host: account.host, username: account.username, ...identity },
      {
        onSuccess: (saved) => {
          onClose();
          onSaved?.(saved);
        },
        onError: (error) => {
          toast.add({
            title: "Error saving commit identity",
            description: describeApiError(error, "Couldn't save the commit identity"),
            type: "error",
          });
        },
      },
    );
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <FieldGroup className="gap-4">
        <Controller
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <Input {...field} id="name" placeholder="Ada Lovelace" aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                {...field}
                id="email"
                type="email"
                placeholder="ada@example.com"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>

      <div className="max-h-38 space-y-2">
        {isLoadingOptions && <IdentityOptionsSkeleton host={account.host} />}

        {!isLoadingOptions && !hasAccountOptions && (
          <p className="text-muted-foreground text-xs">
            No emails found for this account. Enter the one it uses on {account.host}.
          </p>
        )}

        <IdentityOptions
          label={hasAccountOptions ? `From ${account.host}` : "Your global Git identity, if it belongs to this account"}
          options={options}
          onPick={({ name, email }) => {
            form.setValue("name", name, { shouldDirty: true, shouldValidate: true });
            form.setValue("email", email, { shouldDirty: true, shouldValidate: true });
          }}
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={isPending} onClick={onClose}>
          Cancel
        </Button>

        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : "Save"}
        </Button>
      </div>
    </form>
  );
}

function IdentityOptionsSkeleton({ host }: { host: string }) {
  return (
    <div className="space-y-2" role="status">
      <p className="text-muted-foreground text-xs">Asking {host} for this account's emails...</p>
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  );
}

type TIdentityOptionsProps = {
  label: string;
  options: TGitIdentityOption[];
  onPick: (option: TGitIdentityOption) => void;
};

function IdentityOptions({ label, options, onPick }: TIdentityOptionsProps) {
  if (options.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-xs">{label}</p>

      <ul className="grid max-h-32 gap-2 overflow-y-auto">
        {options.map((option) => (
          <li key={`${option.name}/${option.email}`}>
            <Button
              type="button"
              variant="outline"
              className="h-auto w-full flex-col items-start gap-0 py-1.5 whitespace-normal"
              onClick={() => onPick(option)}
            >
              <span className="text-left break-all">{option.email}</span>
              <span className="text-muted-foreground text-left text-xs font-normal">
                {option.name} · {option.source}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default GitIdentityForm;
