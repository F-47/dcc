import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import type { ClipboardEvent } from "react";
import { Controller, useForm } from "react-hook-form";
import { sshServerPayloadSchema, type TSshServer, type TSshServerPayload } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useGetSshKeyFiles } from "@/services/git/git-ssh-keys";
import { useSaveSshServer } from "@/services/ssh-servers";
import { parseSshCommand } from "./ssh-command";
import SshConfigHostField from "./ssh-config-host-field";

type Props = {
  server: TSshServer | null;
  onClose: () => void;
};

function SshServerForm({ server, onClose }: Props) {
  const saveMutation = useSaveSshServer();
  const { data: keyFiles = [] } = useGetSshKeyFiles();

  const form = useForm<TSshServerPayload>({
    resolver: zodResolver(sshServerPayloadSchema),
    defaultValues: {
      name: server?.name ?? "",
      host: server?.host ?? "",
      port: server?.port ?? null,
      username: server?.username ?? "",
      keyPath: server?.keyPath ?? null,
    },
  });

  const fillFromCommand = (event: ClipboardEvent) => {
    const command = parseSshCommand(event.clipboardData.getData("text"));
    if (!command) return;

    event.preventDefault();
    const { name, ...current } = form.getValues();
    const values = { ...current, ...command.fields };
    form.reset({ ...values, name: name || values.host.slice(0, 60) }, { keepDefaultValues: true });

    if (command.ignored.length > 0) {
      toast.add({
        title: "Part of the command was left out",
        description: `DevEye doesn't save: ${command.ignored.join(", ")}`,
        type: "warning",
      });
    }
  };

  const onSubmit = (data: TSshServerPayload) =>
    saveMutation.mutate(
      { id: server?.id ?? null, data },
      {
        onSuccess: () => {
          toast.add({ title: server ? "Server updated" : "Server added", description: data.name, type: "success" });
          onClose();
        },
        onError: (error) =>
          toast.add({
            title: "Couldn't save the server",
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <FieldGroup className="gap-4">
        {!server && (
          <SshConfigHostField
            onPick={({ host, username }) =>
              form.reset({ name: host.slice(0, 60), host, username, port: null, keyPath: null })
            }
          />
        )}

        <Controller
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="ssh-name">Name</FieldLabel>
              <Input {...field} id="ssh-name" placeholder="Staging" aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <div className="grid grid-cols-[1fr_6rem] gap-4">
          <Controller
            name="host"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="ssh-host">Host</FieldLabel>
                <Input
                  {...field}
                  onPaste={fillFromCommand}
                  id="ssh-host"
                  placeholder="203.0.113.10"
                  aria-invalid={fieldState.invalid}
                  aria-describedby="ssh-host-description"
                />
                <FieldDescription id="ssh-host-description" className="text-xs">
                  Or paste a whole command, like ssh ubuntu@203.0.113.10
                </FieldDescription>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Controller
            name="port"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="ssh-port">Port</FieldLabel>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  onChange={(event) => field.onChange(event.target.value ? Number(event.target.value) : null)}
                  id="ssh-port"
                  type="number"
                  placeholder="22"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        </div>

        <Controller
          name="username"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="ssh-username">Username</FieldLabel>
              <Input
                {...field}
                id="ssh-username"
                placeholder="ubuntu"
                autoCapitalize="none"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="keyPath"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="ssh-key">Private key (optional)</FieldLabel>
              <Input
                {...field}
                value={field.value ?? ""}
                onChange={(event) => field.onChange(event.target.value || null)}
                id="ssh-key"
                list="ssh-key-files"
                placeholder="~/.ssh/id_ed25519"
                spellCheck={false}
                aria-invalid={fieldState.invalid}
                aria-describedby="ssh-key-description"
              />
              <datalist id="ssh-key-files">
                {keyFiles.map(({ path }) => (
                  <option key={path} value={path} />
                ))}
              </datalist>
              <FieldDescription id="ssh-key-description" className="text-xs">
                DevEye saves only the path, never the key. Without one, SSH tries your usual keys, then DevEye asks for
                a password.
              </FieldDescription>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={saveMutation.isPending} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saveMutation.isPending}>
          {saveMutation.isPending && <Loader2 className="size-4 animate-spin" />}
          {saveMutation.isPending ? "Saving..." : server ? "Save changes" : "Add server"}
        </Button>
      </div>
    </form>
  );
}

export default SshServerForm;
