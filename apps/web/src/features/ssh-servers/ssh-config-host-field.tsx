import type { TSshConfigHost } from "@deveye/shared";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { describeApiError } from "@/services/api/axios";
import { useGetSshConfigHosts, useGetSshServers, useReadSshConfigHost } from "@/services/ssh-servers";

type Props = {
  onPick: (host: TSshConfigHost) => void;
};

function SshConfigHostField({ onPick }: Props) {
  const { data: hosts = [], error: listError } = useGetSshConfigHosts();
  const { data: servers = [] } = useGetSshServers();
  const readMutation = useReadSshConfigHost();
  const error = listError ?? readMutation.error;

  if (hosts.length === 0 && !error) return null;

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor="ssh-config-host">Pick from your SSH config</FieldLabel>
      <Combobox
        items={hosts}
        onValueChange={(host: string | null) => host && readMutation.mutate(host, { onSuccess: onPick })}
        disabled={readMutation.isPending}
      >
        <ComboboxInput
          id="ssh-config-host"
          className="w-full"
          placeholder="Search your hosts"
          disabled={readMutation.isPending}
          aria-invalid={Boolean(error)}
          aria-describedby="ssh-config-host-description"
        />
        <ComboboxContent>
          <ComboboxEmpty>No host matches.</ComboboxEmpty>
          <ComboboxList>
            {(host: string) => (
              <ComboboxItem key={host} value={host}>
                <span className="truncate">{host}</span>
                {servers.some((server) => server.host === host) && (
                  <span className="text-muted-foreground ml-auto text-xs">Already added</span>
                )}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <FieldDescription id="ssh-config-host-description" className="text-xs">
        Optional. SSH takes the address, port, key and jump host from your config, so leave the port and key empty.
      </FieldDescription>
      {error && <FieldError>{describeApiError(error, "Couldn't read your SSH config")}</FieldError>}
    </Field>
  );
}

export default SshConfigHostField;
