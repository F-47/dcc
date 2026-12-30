import type { TRepositoryAccount } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import GitIdentityDialog from "../git-accounts/git-identity-dialog";
import type { TGitAccountSelection } from "./actions/use-git-account-selection";

type Props = {
  repository: TRepositoryAccount;
  selection: TGitAccountSelection;
};

function GitAccountDialogs({ repository, selection }: Props) {
  const { accountToComplete, accountToConfirm, isPending, completeIdentity, confirm, cancelComplete, cancelConfirm } =
    selection;

  return (
    <>
      <GitIdentityDialog account={accountToComplete} onClose={cancelComplete} onSaved={completeIdentity} />

      <Dialog
        open={accountToConfirm !== null}
        onOpenChange={(open) => {
          if (!open && !isPending) cancelConfirm();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Replace this project's Git settings?</DialogTitle>
            <DialogDescription>
              This project already has its own Git settings and commits as {repository.name ?? "no name"} (
              {repository.email ?? "no email"}). It'll commit as {accountToConfirm?.name} ({accountToConfirm?.email})
              and use the login of {accountToConfirm?.username}. The current settings are put back if you stop using the
              account.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={isPending} onClick={cancelConfirm}>
              Keep current settings
            </Button>
            <Button type="button" disabled={isPending} onClick={confirm}>
              {isPending ? "Replacing..." : "Replace settings"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default GitAccountDialogs;
