import { Info } from "lucide-react";
import type { TGitAccount, TGitGlobalIdentity } from "@deveye/shared";
import { isGlobalDefault } from "./account-status";

type Props = {
  accounts: TGitAccount[];
  globalIdentity: TGitGlobalIdentity;
};

function GitGlobalNotice({ accounts, globalIdentity }: Props) {
  if (accounts.some((account) => isGlobalDefault(account, globalIdentity))) return null;

  const { name, email } = globalIdentity;

  return (
    <div className="border-border text-muted-foreground flex items-start gap-3 rounded-xl border p-4 text-sm">
      <Info className="mt-0.5 size-4 shrink-0" />
      {name && email ? (
        <p>
          Git commits as{" "}
          <span className="text-foreground font-medium break-all">
            {name} · {email}
          </span>{" "}
          by default, which doesn't match any account here. If it belongs to one of them, edit that account's identity.
        </p>
      ) : (
        <p>
          Your global Git name or email isn't set, so no account is the default. To choose one, open its menu and select
          Set as global default.
        </p>
      )}
    </div>
  );
}

export default GitGlobalNotice;
