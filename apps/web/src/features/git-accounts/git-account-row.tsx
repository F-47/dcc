import { Globe, KeyRound, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  CREDENTIALS_FILE_SOURCE,
  JETBRAINS_GIT_SOURCE,
  type TGitAccount,
  type TGitGlobalIdentity,
  type TGitLoginSource,
} from "@deveye/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePrefetchSshKey } from "@/services/git/git-ssh-keys";
import { STATE_TONES } from "@/utils/tone";
import { findLoginSources, isAddedManually, isGlobalDefault } from "./account-status";
import GitGlobalDialog from "./git-global-dialog";
import RemoveAccountDialog from "./remove-account-dialog";
import SignOutDialog from "./sign-out-dialog";
import SshKeyDialog from "./ssh-keys/ssh-key-dialog";

type Props = {
  account: TGitAccount;
  globalIdentity?: TGitGlobalIdentity;
  onEdit: (account: TGitAccount) => void;
};

function GitAccountRow({ account, globalIdentity, onEdit }: Props) {
  const [sourceToRemove, setSourceToRemove] = useState<TGitLoginSource | null>(null);
  const [isRemoveOpen, setIsRemoveOpen] = useState(false);
  const [isGlobalOpen, setIsGlobalOpen] = useState(false);
  const [isSshOpen, setIsSshOpen] = useState(false);

  const prefetchSshKey = usePrefetchSshKey(account);

  const { host, username, name, email, sources, hasSshKey } = account;
  const loginSources = findLoginSources(account);
  const isManual = isAddedManually(account);
  const isUsable = sources.length > 0;
  const isGlobal = isGlobalDefault(account, globalIdentity);
  const canBeGlobal = isUsable && Boolean(name && email) && !isGlobal;

  return (
    <li className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-foreground truncate font-medium">{username}</p>
          <Badge variant="outline">{host}</Badge>
          {isGlobal && (
            <Badge variant="outline" className={STATE_TONES.success}>
              Global default
            </Badge>
          )}
          {!isUsable && (
            <Badge variant="outline" className={STATE_TONES.warning}>
              Signed out
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-muted-foreground truncate text-sm">
            {name && email ? `Commits as ${name} · ${email}` : "No commit identity yet"}
          </p>
          {email && isPrivateEmail(email) && (
            <Badge variant="outline" className={STATE_TONES.neutral}>
              Private email
            </Badge>
          )}
        </div>
        {isManual && <p className="text-muted-foreground truncate text-xs">Added manually</p>}
        {loginSources.length > 0 && (
          <p className="text-muted-foreground truncate text-xs">Signed in with {loginSources.join(", ")}</p>
        )}
        {sources.includes(JETBRAINS_GIT_SOURCE) && (
          <p className="text-muted-foreground text-xs">
            Found in a JetBrains IDE
            {sources.length === 1 && ". Its login works only there, so Git may ask you to sign in."}
          </p>
        )}
        {sources.includes(CREDENTIALS_FILE_SOURCE) && (
          <p className="text-muted-foreground text-xs">Saved as plain text in Git's credentials file</p>
        )}
        {hasSshKey && <p className="text-muted-foreground truncate text-xs">SSH key set up</p>}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {!email && (
          <Button variant="outline" aria-label={`Set identity for ${username}`} onClick={() => onEdit(account)}>
            Set identity
          </Button>
        )}

        <DropdownMenu onOpenChange={(open) => open && prefetchSshKey()}>
          <DropdownMenuTrigger
            render={
              <Button variant="ghost" size="icon" aria-label={`Actions for ${username} on ${host}`}>
                <MoreHorizontal />
              </Button>
            }
          />

          <DropdownMenuContent align="end" className="w-auto">
            <DropdownMenuItem onClick={() => onEdit(account)}>
              <Pencil />
              {isManual ? "Edit account" : "Edit identity"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setIsSshOpen(true)}>
              <KeyRound />
              {hasSshKey ? "SSH key" : "Set up SSH"}
            </DropdownMenuItem>
            {canBeGlobal && (
              <DropdownMenuItem onClick={() => setIsGlobalOpen(true)}>
                <Globe />
                Set as global default
              </DropdownMenuItem>
            )}
            {isManual && (
              <DropdownMenuItem variant="destructive" onClick={() => setIsRemoveOpen(true)}>
                <Trash2 />
                Remove account
              </DropdownMenuItem>
            )}
            {loginSources.map((source) => (
              <DropdownMenuItem key={source} variant="destructive" onClick={() => setSourceToRemove(source)}>
                <Trash2 />
                Sign out of {source}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <GitGlobalDialog
        account={account}
        current={globalIdentity}
        isOpen={isGlobalOpen}
        onClose={() => setIsGlobalOpen(false)}
      />

      <SshKeyDialog account={account} isOpen={isSshOpen} onClose={() => setIsSshOpen(false)} />
      <SignOutDialog account={account} source={sourceToRemove} onClose={() => setSourceToRemove(null)} />
      <RemoveAccountDialog account={account} isOpen={isRemoveOpen} onClose={() => setIsRemoveOpen(false)} />
    </li>
  );
}

// GitHub and GitLab both give out noreply addresses that hide the real email.
function isPrivateEmail(email: string) {
  return email.includes("@users.noreply.");
}

export default GitAccountRow;
