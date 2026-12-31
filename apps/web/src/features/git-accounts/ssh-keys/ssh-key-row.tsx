import { ChevronDown, CircleCheck, KeyRound, Trash2, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import type { TGitAccountKey, TGitGlobalIdentity, TSshAccount, TSshDiscovery, TSshKeyFile } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useChooseSshKey, useDiscoverSshAccounts, useGetSshSites } from "@/services/git/git-ssh-keys";
import ManualAccountDialog from "../manual-account-dialog";
import DeleteSshKeyDialog from "./delete-ssh-key-dialog";
import OtherSiteForm from "./other-site-form";
import { describeFailedHost, describeKeyWithoutAccount, describeUsers, fileNameOf } from "./ssh-key";

const PUBLIC_SITES = ["github.com", "gitlab.com"];
const SITE_NAMES: Record<string, string> = { "github.com": "GitHub", "gitlab.com": "GitLab" };

type Props = {
  file: TSshKeyFile;
  identity: TGitGlobalIdentity | undefined;
};

function SshKeyRow({ file: { path, usedBy }, identity }: Props) {
  const sites = useGetSshSites().data ?? PUBLIC_SITES;
  const discoverMutation = useDiscoverSshAccounts();
  const chooseMutation = useChooseSshKey();
  const [accountToAdd, setAccountToAdd] = useState<TGitAccountKey | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const addressRef = useRef<HTMLInputElement>(null);
  const { data: discovery, error, isPending } = discoverMutation;
  const name = fileNameOf(path);

  const check = (host?: string) => {
    if (host === undefined || sites.includes(host)) setIsTyping(false);
    discoverMutation.mutate({ path, host });
  };

  const connect = ({ host, username }: TGitAccountKey) =>
    chooseMutation.mutate(
      { host, username, path },
      {
        onSuccess: () => {
          setIsTyping(false);
          discoverMutation.reset();
          toast.add({
            title: "SSH account ready",
            description: `${username} on ${host} uses ${name}. Choose it in a project.`,
            type: "success",
          });
        },
        onError: (chooseError) =>
          toast.add({
            title: "Error setting up the SSH key",
            description: describeApiError(chooseError, "Couldn't set up the SSH key"),
            type: "error",
          }),
      },
    );

  return (
    <li className="grid min-w-0 gap-3 rounded-lg border p-3 text-sm">
      <div className="flex min-w-0 items-center gap-2">
        <KeyRound className="text-muted-foreground size-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-xs" title={path}>
            {name}
          </p>
          <p className="text-muted-foreground truncate text-xs">
            {usedBy.length > 0 ? `Used by ${describeUsers(usedBy)}` : "Not connected yet"}
          </p>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="outline" size="sm" disabled={isPending} aria-label={`Choose the site of ${name}`} />
            }
          >
            {isPending ? "Checking..." : "Choose site"}
            <ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto" finalFocus={() => addressRef.current ?? true}>
            {sites.map((host) => (
              <DropdownMenuItem key={host} onClick={() => check(host)}>
                {SITE_NAMES[host] ?? host}
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem
              onClick={() => {
                discoverMutation.reset();
                setIsTyping(true);
              }}
            >
              Another site...
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => check()}>Not sure, try them all</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${name}`} onClick={() => setIsDeleteOpen(true)}>
          <Trash2 />
        </Button>
      </div>

      {isTyping && <OtherSiteForm inputRef={addressRef} isPending={isPending} onSubmit={check} />}

      <div aria-live="polite" className="grid min-w-0 gap-3 empty:hidden">
        {error && <p className="text-destructive">{describeApiError(error, "Couldn't check this key")}</p>}
        {discovery?.accounts.map((account) => (
          <FoundAccount
            key={`${account.host}/${account.username}`}
            account={account}
            isPending={chooseMutation.isPending}
            onConnect={() => (account.isAdded ? connect(account) : setAccountToAdd(account))}
          />
        ))}
        {discovery && describeProblems(discovery).map((text) => <Problem key={text} text={text} />)}
      </div>

      <DeleteSshKeyDialog path={isDeleteOpen ? path : null} usedBy={usedBy} onClose={() => setIsDeleteOpen(false)} />
      <ManualAccountDialog
        mode="add"
        account={null}
        found={
          accountToAdd && {
            host: accountToAdd.host,
            username: accountToAdd.username,
            name: identity?.name ?? "",
            email: identity?.email ?? "",
          }
        }
        isOpen={accountToAdd !== null}
        onClose={() => setAccountToAdd(null)}
        onAdded={connect}
      />
    </li>
  );
}

type TFoundAccountProps = {
  account: TSshAccount;
  isPending: boolean;
  onConnect: () => void;
};

function FoundAccount({ account: { host, username, isAdded, keys }, isPending, onConnect }: TFoundAccountProps) {
  const isConnected = keys.some(({ isUsed }) => isUsed);

  return (
    <div className="flex min-w-0 items-center gap-2">
      <CircleCheck className="text-success size-4 shrink-0" />
      <p className="min-w-0 flex-1 truncate">
        <span className="font-medium">{username}</span> <span className="text-muted-foreground">{host}</span>
      </p>
      {isConnected ? (
        <span className="text-muted-foreground text-xs">Already connected</span>
      ) : (
        <Button
          size="sm"
          disabled={isPending}
          aria-label={`${isAdded ? "Use this key for" : "Add"} ${username} on ${host}`}
          onClick={onConnect}
        >
          {isAdded ? "Use this key" : "Add account"}
        </Button>
      )}
    </div>
  );
}

function Problem({ text }: { text: string }) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <TriangleAlert className="text-warning mt-0.5 size-4 shrink-0" />
      <p className="text-muted-foreground min-w-0 break-words">{text}</p>
    </div>
  );
}

// A site that didn't answer says nothing about the key, so it isn't called refused there.
function describeProblems({ hosts, otherKeys, failedHosts }: TSshDiscovery) {
  const answered = hosts.filter((host) => failedHosts.every((failure) => failure.host !== host));

  return [
    ...otherKeys
      .filter(({ reason }) => reason !== "unknown" || answered.length > 0)
      .map((key) => describeKeyWithoutAccount(key, answered)),
    ...failedHosts.map(describeFailedHost),
  ];
}

export default SshKeyRow;
