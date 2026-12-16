import { KeyRound, PlugZap, Settings2 } from "lucide-react";
import { Link } from "react-router";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import type { TSshActions } from "./actions/ssh-actions";
import RemoteSwitchItems from "./remote-switch-items";

type Props = {
  canCheck: boolean;
  ssh: TSshActions | null;
  onCheck: () => void;
  onSetUpSsh: () => void;
};

function GitAccountActions({ canCheck, ssh, onCheck, onSetUpSsh }: Props) {
  return (
    <>
      {canCheck && (
        <DropdownMenuItem onClick={onCheck}>
          <PlugZap />
          Check connection
        </DropdownMenuItem>
      )}
      {ssh?.canSetUp && (
        <DropdownMenuItem onClick={onSetUpSsh}>
          <KeyRound />
          Set up SSH for {ssh.account.username}
        </DropdownMenuItem>
      )}
      {ssh && <RemoteSwitchItems account={ssh.account} remotes={ssh.remotes} onSwitch={ssh.switchRemote} />}
      <DropdownMenuItem render={<Link to="/git-accounts" />}>
        <Settings2 />
        Manage accounts
      </DropdownMenuItem>
    </>
  );
}

export default GitAccountActions;
