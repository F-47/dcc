import { cn } from "cn";
import { CircleCheck, KeyRound, Search, TriangleAlert } from "lucide-react";
import { useState, type SubmitEvent } from "react";
import {
  discoverSshSchema,
  type TGitAccountKey,
  type TGitGlobalIdentity,
  type TManualGitAccountPayload,
  type TSshAccount,
  type TSshDiscovery,
} from "@deveye/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useChooseSshKey, useDiscoverSshAccounts } from "@/services/git/git-ssh-keys";
import ManualAccountDialog from "../manual-account-dialog";
import { describeFailedHost, describeKeyWithoutAccount, fileNameOf } from "./ssh-key";

type Props = {
  // Most people commit as one person, so the global identity is a good start for a found account.
  identity: TGitGlobalIdentity | undefined;
  isOpen: boolean;
  onClose: () => void;
};

function DiscoverSshDialog({ identity, isOpen, onClose }: Props) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Discover SSH accounts</DialogTitle>
          <DialogDescription>
            Tries your SSH keys one by one on GitHub, GitLab, the sites of your projects and Git accounts, and the Git
            servers in your SSH config, to see which accounts they belong to. Your private keys stay on this computer.
          </DialogDescription>
        </DialogHeader>

        {isOpen && <Discovery identity={identity} />}
      </DialogContent>
    </Dialog>
  );
}

function Discovery({ identity }: Pick<Props, "identity">) {
  const { mutate: discover, data, error, isPending } = useDiscoverSshAccounts();
  const [address, setAddress] = useState("");
  const [isAddressWrong, setIsAddressWrong] = useState(false);

  const handleSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    const site = discoverSshSchema.safeParse({ host: address.trim() || undefined });
    setIsAddressWrong(!site.success);
    if (site.success) discover(site.data);
  };

  return (
    <div className="grid min-w-0 gap-4">
      <form className="grid gap-3" onSubmit={handleSubmit}>
        <Field data-invalid={isAddressWrong}>
          <FieldLabel htmlFor="git-site">Your company's Git site (optional)</FieldLabel>
          <Input
            id="git-site"
            value={address}
            placeholder="gitlab.company.com"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={isAddressWrong}
            aria-describedby="git-site-help"
            onChange={(event) => {
              setAddress(event.target.value);
              setIsAddressWrong(false);
            }}
          />
          <FieldDescription id="git-site-help" className={cn(isAddressWrong && "text-destructive")}>
            {isAddressWrong
              ? "Enter an address like gitlab.company.com."
              : "Paste its address or a repository link if DevEye doesn't find it by itself."}
          </FieldDescription>
        </Field>
        <Button
          type="submit"
          className="justify-self-start"
          variant={data ? "outline" : "default"}
          disabled={isPending}
        >
          <Search />
          {isPending ? "Trying your keys..." : data ? "Try again" : "Try my keys"}
        </Button>
      </form>

      <div aria-live="polite" className="min-w-0 text-sm">
        {!isPending && error && (
          <p className="text-destructive">{describeApiError(error, "Couldn't look for SSH accounts")}</p>
        )}
        {!isPending && !error && data && <Results discovery={data} identity={identity} />}
      </div>
    </div>
  );
}

type TFoundKey = TGitAccountKey & { path: string };

function Results({ discovery, identity }: { discovery: TSshDiscovery; identity: Props["identity"] }) {
  const { keyCount, hosts, accounts, otherKeys, failedHosts } = discovery;
  const chooseMutation = useChooseSshKey();
  const [keyToAdd, setKeyToAdd] = useState<TFoundKey | null>(null);
  const [doneIds, setDoneIds] = useState<string[]>([]);

  const handleUse = ({ host, username, path }: TFoundKey, foundAs = { host, username }) => {
    chooseMutation.mutate(
      { host, username, path },
      {
        onSuccess: () => {
          setDoneIds((ids) => [...ids, toId(foundAs)]);
          toast.add({
            title: "SSH account ready",
            description: `${username} on ${host} uses ${fileNameOf(path)}. Choose it in a project.`,
            type: "success",
          });
        },
        onError: (error) => {
          toast.add({
            title: "Error setting up the SSH key",
            description: describeApiError(error, "Couldn't set up the SSH key"),
            type: "error",
          });
        },
      },
    );
  };

  if (keyCount === 0) {
    return <p>No SSH keys found in your .ssh folder or SSH config. A key needs its .pub file next to it.</p>;
  }

  const found: TManualGitAccountPayload | null = keyToAdd && {
    host: keyToAdd.host,
    username: keyToAdd.username,
    name: identity?.name ?? "",
    email: identity?.email ?? "",
  };

  return (
    <div className="grid max-h-96 min-w-0 gap-4 overflow-y-auto">
      <p className="text-muted-foreground text-xs">
        {keyCount} {keyCount === 1 ? "key" : "keys"} checked
        {accounts.length === 0 && ", no accounts found"}
      </p>
      {hosts.length > 0 && <p className="text-muted-foreground text-xs break-words">Sites tried: {hosts.join(", ")}</p>}

      {accounts.length > 0 && (
        <ul className="grid gap-2">
          {accounts.map((account) => (
            <FoundAccount
              key={toId(account)}
              account={account}
              isDone={doneIds.includes(toId(account)) || account.keys.some(({ isUsed }) => isUsed)}
              isPending={chooseMutation.isPending}
              onPick={(path) => {
                const key = { host: account.host, username: account.username, path };

                if (account.isAdded) handleUse(key);
                else setKeyToAdd(key);
              }}
            />
          ))}
        </ul>
      )}

      {(otherKeys.length > 0 || failedHosts.length > 0) && (
        <ul className="grid gap-3">
          {otherKeys.map((key) => (
            <Problem key={key.path} title={fileNameOf(key.path)} text={describeKeyWithoutAccount(key)} />
          ))}
          {failedHosts.map((failure) => (
            <Problem key={failure.host} title={failure.host} text={describeFailedHost(failure)} />
          ))}
        </ul>
      )}

      <ManualAccountDialog
        mode="add"
        account={null}
        found={found}
        isOpen={keyToAdd !== null}
        onClose={() => setKeyToAdd(null)}
        onAdded={({ host, username }) => {
          if (keyToAdd) handleUse({ host, username, path: keyToAdd.path }, keyToAdd);
        }}
      />
    </div>
  );
}

type TFoundAccountProps = {
  account: TSshAccount;
  isDone: boolean;
  isPending: boolean;
  onPick: (path: string) => void;
};

function FoundAccount({ account, isDone, isPending, onPick }: TFoundAccountProps) {
  const { host, username, isAdded, keys } = account;

  return (
    <li className="grid gap-2 rounded-lg border p-3">
      <div className="flex min-w-0 items-center gap-2">
        <CircleCheck className="text-success size-4 shrink-0" />
        <span className="truncate font-medium">{username}</span>
        <span className="text-muted-foreground truncate">{host}</span>
        {isDone && (
          <Badge variant="secondary" className="ml-auto">
            Already added
          </Badge>
        )}
      </div>

      {keys.map(({ path }) => (
        <div key={path} className="flex min-w-0 items-center gap-2">
          <KeyRound className="text-muted-foreground size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate font-mono text-xs" title={path}>
            {fileNameOf(path)}
          </span>
          {!isDone && (
            <Button
              variant="outline"
              size="sm"
              disabled={isPending}
              aria-label={`${isAdded ? "Use" : "Add"} ${username} on ${host} with ${fileNameOf(path)}`}
              onClick={() => onPick(path)}
            >
              {isAdded ? "Use this key" : "Add with this key"}
            </Button>
          )}
        </div>
      ))}
    </li>
  );
}

function Problem({ title, text }: { title: string | undefined; text: string }) {
  return (
    <li className="flex min-w-0 items-start gap-2">
      <TriangleAlert className="text-warning mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">
        <p className="truncate font-medium">{title}</p>
        <p className="text-muted-foreground break-words">{text}</p>
      </div>
    </li>
  );
}

function toId({ host, username }: TGitAccountKey) {
  return `${host}/${username}`;
}

export default DiscoverSshDialog;
