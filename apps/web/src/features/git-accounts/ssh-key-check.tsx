import { CircleCheck, PlugZap, TriangleAlert } from "lucide-react";
import type { TGitAccount, TSshKeyCheck } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { describeApiError } from "@/services/axios";
import { useCheckSshKey, useTrustSshHost } from "@/services/git-ssh-keys";
import { describeCheck } from "./ssh-key";

type Props = {
  account: TGitAccount;
};

function SshKeyCheck({ account }: Props) {
  const checkMutation = useCheckSshKey();
  const trustMutation = useTrustSshHost();

  const { host, username } = account;
  const isPending = checkMutation.isPending || trustMutation.isPending;
  const error = trustMutation.error ?? checkMutation.error;
  const result = trustMutation.data ?? checkMutation.data;

  const handleCheck = () => {
    trustMutation.reset();
    checkMutation.mutate({ host, username });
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
            onTrust={(hostFingerprint) => trustMutation.mutate({ host, username, hostFingerprint })}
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
};

function CheckResult({ account, result, onTrust }: TCheckResultProps) {
  const { state, hostFingerprint } = result;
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
      </div>
    </div>
  );
}

export default SshKeyCheck;
