import { CircleUser, KeyRound, Plus } from "lucide-react";
import { useState } from "react";
import type { TGitAccount } from "@deveye/shared";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import QueryFallback from "@/components/states/query-fallback";
import { Button } from "@/components/ui/button";
import { isAddedManually } from "@/features/git-accounts/account-status";
import GitAccountRow from "@/features/git-accounts/git-account-row";
import GitGlobalNotice from "@/features/git-accounts/git-global-notice";
import GitIdentityDialog from "@/features/git-accounts/git-identity-dialog";
import ManualAccountDialog from "@/features/git-accounts/manual-account-dialog";
import DiscoverSshDialog from "@/features/git-accounts/ssh-keys/discover-ssh-dialog";
import { useGetGitAccounts, useGetGlobalGitDefault } from "@/services/git/git-accounts";

function GitAccountsPage() {
  const [accountToEdit, setAccountToEdit] = useState<TGitAccount | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isDiscoverOpen, setIsDiscoverOpen] = useState(false);

  const accountsQuery = useGetGitAccounts();
  const globalQuery = useGetGlobalGitDefault();
  const accounts = accountsQuery.data;

  const isEditingManual = accountToEdit !== null && isAddedManually(accountToEdit);

  if (!accounts || globalQuery.isPending) {
    return (
      <QueryFallback
        query={accounts ? globalQuery : accountsQuery}
        loadingLabel="Looking for Git accounts..."
        errorTitle="Couldn't load Git accounts"
        errorFallback="We couldn't retrieve your Git accounts."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={CircleUser}
          category="Version control"
          title="Git accounts"
          description="Accounts found on this device or added by you. Choose one per project from the bar at the bottom."
        />

        <div className="flex shrink-0 flex-wrap gap-2">
          <Button variant="outline" onClick={() => setIsDiscoverOpen(true)}>
            <KeyRound className="size-4" />
            Discover SSH accounts
          </Button>
          <Button onClick={() => setIsAddOpen(true)}>
            <Plus className="size-4" />
            Add account
          </Button>
        </div>
      </div>

      {accounts.length > 0 && globalQuery.data && (
        <GitGlobalNotice accounts={accounts} globalIdentity={globalQuery.data} />
      )}

      {accounts.length === 0 ? (
        <EmptyState
          icon={CircleUser}
          title="No Git accounts found"
          description="Sign in with GitHub CLI, GitLab CLI, or your credential manager, then come back. If you use SSH keys, discover their accounts, or add an account yourself. DevEye never asks for a password or token."
        />
      ) : (
        <ul className="border-border divide-border divide-y rounded-xl border">
          {accounts.map((account) => (
            <GitAccountRow
              key={`${account.host}/${account.username}`}
              account={account}
              globalIdentity={globalQuery.data}
              onEdit={setAccountToEdit}
            />
          ))}
        </ul>
      )}

      <GitIdentityDialog account={isEditingManual ? null : accountToEdit} onClose={() => setAccountToEdit(null)} />
      <DiscoverSshDialog identity={globalQuery.data} isOpen={isDiscoverOpen} onClose={() => setIsDiscoverOpen(false)} />
      <ManualAccountDialog mode="add" account={null} isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />
      <ManualAccountDialog
        mode="edit"
        account={accountToEdit}
        isOpen={isEditingManual}
        onClose={() => setAccountToEdit(null)}
      />
    </div>
  );
}

export default GitAccountsPage;
