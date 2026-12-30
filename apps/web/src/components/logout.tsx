import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, Unplug } from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { clearToken } from "@/services/api/token-storage";
import { logout } from "@/services/auth";

function Logout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      clearToken();
      queryClient.clear();
      navigate("/pair", { replace: true });
    },
    onError: (error) => {
      toast.add({
        title: "Couldn't disconnect",
        description: describeApiError(error, "Please try again."),
        type: "error",
      });
    },
  });

  const isLoggingOut = logoutMutation.isPending;

  return (
    <Button variant="outline" onClick={() => logoutMutation.mutate()} disabled={isLoggingOut}>
      {isLoggingOut ? <LoaderCircle className="animate-spin" /> : <Unplug />}
      {isLoggingOut ? "Disconnecting..." : "Disconnect"}
    </Button>
  );
}

export default Logout;
