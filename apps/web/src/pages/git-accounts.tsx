import { CircleUser } from "lucide-react";
import { useState } from "react";
import type { TGitAccount } from "@dcc/shared";
import EmptyState from "@/components/empty-state";
import PageIntro from "@/components/page-intro";
import QueryFallback from "@/components/query-fallback";
import GitAccountRow from "@/features/git-accounts/git-account-row";
import GitIdentityDialog from "@/features/git-accounts/git-identity-dialog";
import { useGetGitAccounts, useGetGlobalGitIdentity } from "@/services/git-accounts";

function GitAccountsPage() {
  const [accountToEdit, setAccountToEdit] = useState<TGitAccount | null>(null);

  const accountsQuery = useGetGitAccounts();
  const { data: globalIdentity } = useGetGlobalGitIdentity();
  const accounts = accountsQuery.data;

  if (!accounts) {
    return (
      <QueryFallback
        query={accountsQuery}
        loadingLabel="Looking for Git accounts..."
        errorTitle="Couldn't load Git accounts"
        errorFallback="We couldn't retrieve your Git accounts."
      />
    );
  }

  return (
    <div className="space-y-8">
      <PageIntro
        icon={CircleUser}
        category="Version control"
        title="Git accounts"
        description="Accounts signed in on this device. Choose one per project from the project's header."
      />

      {accounts.length === 0 ? (
        <EmptyState
          icon={CircleUser}
          title="No Git accounts found"
          description="Sign in with GitHub CLI, GitLab CLI, or your credential manager, then come back. DCC never asks for a password or token."
        />
      ) : (
        <ul className="border-border divide-border divide-y rounded-xl border">
          {accounts.map((account) => (
            <GitAccountRow
              key={`${account.host}/${account.username}`}
              account={account}
              globalIdentity={globalIdentity}
              onEdit={setAccountToEdit}
            />
          ))}
        </ul>
      )}

      <GitIdentityDialog account={accountToEdit} onClose={() => setAccountToEdit(null)} />
    </div>
  );
}

export default GitAccountsPage;
