import { CircleCheck, PlugZap, TriangleAlert } from "lucide-react";
import type { TGitAccount, TSshKeyCheck } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { describeApiError } from "@/services/api/axios";
import { useCheckSshKey, useForgetSshHost, useTrustSshHost } from "@/services/git/git-ssh-keys";
import { describeCheck } from "./ssh-key";

type Props = {
  account: TGitAccount;
  onConnected?: () => void;
};

function SshKeyCheck({ account, onConnected }: Props) {
  const checkMutation = useCheckSshKey();
  const trustMutation = useTrustSshHost();
  const forgetMutation = useForgetSshHost();

  const { host, username } = account;
  const isPending = checkMutation.isPending || trustMutation.isPending || forgetMutation.isPending;
  const error = trustMutation.error ?? forgetMutation.error ?? checkMutation.error;
  const result = trustMutation.data ?? forgetMutation.data ?? checkMutation.data;

  const options = {
    onSuccess: ({ state }: TSshKeyCheck) => {
      if (state === "connected") onConnected?.();
    },
  };

  const handleCheck = () => {
    trustMutation.reset();
    forgetMutation.reset();
    checkMutation.mutate({ host, username }, options);
  };

  const handleForget = () => {
    trustMutation.reset();
    forgetMutation.mutate({ host, username }, options);
  };

  return (
    <div className="grid min-w-0 gap-3">
      <div>
        <Button variant="outline" disabled={isPending} onClick={handleCheck}>
          <PlugZap />
          {isPending ? "Testing..." : "Test connection"}
        </Button>
      </div>

      <div aria-live="polite" className="min-w-0 text-sm">
        {!isPending && error && <p className="text-destructive">{describeApiError(error, "Couldn't test the key")}</p>}
        {!isPending && !error && result && (
          <CheckResult
            account={account}
            result={result}
            onTrust={(hostFingerprint) => trustMutation.mutate({ host, username, hostFingerprint }, options)}
            onForget={handleForget}
          />
        )}
      </div>
    </div>
  );
}

type TCheckResultProps = {
  account: TGitAccount;
  result: TSshKeyCheck;
  onTrust: (hostFingerprint: string) => void;
  onForget: () => void;
};

function CheckResult({ account, result, onTrust, onForget }: TCheckResultProps) {
  const { state, hostFingerprint, canForgetHost } = result;
  const Icon = state === "connected" ? CircleCheck : TriangleAlert;

  return (
    <div className="flex min-w-0 items-start gap-2">
      <Icon
        className={
          state === "connected" ? "text-success mt-0.5 size-4 shrink-0" : "text-warning mt-0.5 size-4 shrink-0"
        }
      />
      <div className="min-w-0 space-y-2">
        <p>{describeCheck(result, account)}</p>
        {hostFingerprint && (
          <>
            <p className="bg-muted/50 rounded-md border p-2 font-mono text-xs break-all">{hostFingerprint}</p>
            <Button variant="outline" onClick={() => onTrust(hostFingerprint)}>
              It matches, trust {account.host}
            </Button>
          </>
        )}
        {canForgetHost && (
          <Button variant="destructive" onClick={onForget}>
            It was replaced, forget the old identity
          </Button>
        )}
      </div>
    </div>
  );
}

export default SshKeyCheck;
