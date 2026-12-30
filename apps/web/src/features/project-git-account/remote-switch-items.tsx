import { ArrowLeftRight, KeyRound } from "lucide-react";
import type { TGitAccount, TRepositoryRemote } from "@deveye/shared";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import type { TRemoteProtocol } from "./actions/use-remote-switch";
import { findSwitchableRemotes } from "./git-account";

type Props = {
  account: TGitAccount;
  remotes: TRepositoryRemote[];
  onSwitch: (remote: string, protocol: TRemoteProtocol) => void;
};

function RemoteSwitchItems({ account, remotes, onSwitch }: Props) {
  const { toSsh, toHttps } = findSwitchableRemotes(account, remotes);

  return (
    <>
      {account.hasSshKey &&
        toSsh.map((remote) => (
          <DropdownMenuItem key={`ssh/${remote}`} onClick={() => onSwitch(remote, "ssh")}>
            <KeyRound />
            Use SSH key for {remote}
          </DropdownMenuItem>
        ))}
      {toHttps.map((remote) => (
        <DropdownMenuItem key={`https/${remote}`} onClick={() => onSwitch(remote, "https")}>
          <ArrowLeftRight />
          Switch {remote} back to HTTPS
        </DropdownMenuItem>
      ))}
    </>
  );
}

export default RemoteSwitchItems;
