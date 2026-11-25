import { Globe, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { MANUAL_GIT_SOURCE, type TGitAccount, type TGitGlobalIdentity, type TGitLoginSource } from "@dcc/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/axios";
import { useRemoveGitLogin } from "@/services/git-accounts";
import { STATE_TONES } from "@/utils/tone";
import GitGlobalDialog from "./git-global-dialog";

type Props = {
  account: TGitAccount;
  globalIdentity?: TGitGlobalIdentity;
  onEdit: (account: TGitAccount) => void;
};

function GitAccountRow({ account, globalIdentity, onEdit }: Props) {
  const [sourceToRemove, setSourceToRemove] = useState<TGitLoginSource | null>(null);

  const [isGlobalOpen, setIsGlobalOpen] = useState(false);

  const removeLoginMutation = useRemoveGitLogin();

  const { host, username, name, email, sources } = account;
  const isSignedIn = sources.length > 0;
  const loginSources = sources.filter((source): source is TGitLoginSource => source !== MANUAL_GIT_SOURCE);
  const isGlobal =
    Boolean(name && email) && name === globalIdentity?.name && email === globalIdentity?.email?.toLowerCase();
  const canBeGlobal = isSignedIn && Boolean(name && email) && !isGlobal;

  const handleRemove = () => {
    if (!sourceToRemove) return;

    removeLoginMutation.mutate(
      { host, username, source: sourceToRemove },
      {
        onSuccess: () => {
          toast.add({
            title: "Login removed",
            description: `${username} was signed out of ${sourceToRemove}.`,
            type: "success",
          });

          setSourceToRemove(null);
        },
        onError: (error) => {
          toast.add({
            title: "Error removing login",
            description: describeApiError(error, "Couldn't remove the login"),
            type: "error",
          });
        },
      },
    );
  };

  return (
    <li className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-foreground truncate font-medium">{username}</p>
          <Badge variant="outline">{host}</Badge>
          {isGlobal && (
            <Badge variant="outline" className={STATE_TONES.success}>
              Global
            </Badge>
          )}
          {!isSignedIn && (
            <Badge variant="outline" className={STATE_TONES.warning}>
              Signed out
            </Badge>
          )}
        </div>
        <p className="text-muted-foreground truncate text-sm">
          {name && email ? `${name} · ${email}` : "No commit email yet"}
        </p>
        {isSignedIn && <p className="text-muted-foreground truncate text-xs">Signed in with {sources.join(", ")}</p>}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {!email && (
          <Button variant="outline" aria-label={`Set commit email for ${username}`} onClick={() => onEdit(account)}>
            Set commit email
          </Button>
        )}

        <DropdownMenu>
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
              Edit commit details
            </DropdownMenuItem>
            {canBeGlobal && (
              <DropdownMenuItem onClick={() => setIsGlobalOpen(true)}>
                <Globe />
                Use globally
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

      <ConfirmRemoveDialog
        open={sourceToRemove !== null}
        onOpenChange={(open) => {
          if (!open && !removeLoginMutation.isPending) setSourceToRemove(null);
        }}
        title="Sign out on this device?"
        body={
          <>
            <strong>{username}</strong> will be signed out of {sourceToRemove} on this device. Projects that use it
            can't push or pull until you sign in again. Your account on {host} isn't deleted.
          </>
        }
        confirmLabel="Sign out"
        keepLabel="Stay signed in"
        pending={removeLoginMutation.isPending}
        onConfirm={handleRemove}
      />
    </li>
  );
}

export default GitAccountRow;
