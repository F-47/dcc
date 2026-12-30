import type { TSwitchRemoteProtocolPayload } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useSwitchRemoteProtocol } from "@/services/git/git";

export type TRemoteProtocol = TSwitchRemoteProtocolPayload["protocol"];

export function useRemoteSwitch(projectId: string) {
  const switchMutation = useSwitchRemoteProtocol(projectId);

  const switchTo = (remote: string, protocol: TRemoteProtocol) => {
    switchMutation.mutate(
      { remote, protocol },
      {
        // The account may have been selected a moment ago, so its name comes from the answer.
        onSuccess: ({ account }) => {
          const username = account?.username;

          toast.add({
            title: `${remote} now uses ${protocol === "ssh" ? "SSH" : "HTTPS"}`,
            description:
              protocol === "ssh"
                ? `Git signs in with the SSH key of ${username}.`
                : `Git signs in with the login of ${username}.`,
            type: "success",
          });
        },
        onError: (error) => {
          toast.add({
            title: "Couldn't switch the remote",
            description: describeApiError(error, `Couldn't switch ${remote}`),
            type: "error",
          });
        },
      },
    );
  };

  return { switchTo, isPending: switchMutation.isPending };
}
