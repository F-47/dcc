import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { clearToken, getToken } from "@/services/api/token-storage";
import { me } from "@/services/auth";

export function useAuth() {
  const token = getToken();

  const query = useQuery({
    queryKey: ["auth", "me"],
    queryFn: me,
    enabled: !!token,
    retry: false,
  });

  useEffect(() => {
    if (query.error && "status" in query.error && query.error.status === 401) {
      clearToken();
    }
  }, [query.error]);

  if (!token) {
    return { status: "unauthenticated" as const, query };
  }

  if (query.isPending) {
    return { status: "connecting" as const, query };
  }

  if (query.isError) {
    if ("status" in query.error && query.error.status === 401) {
      return { status: "unauthenticated" as const, query };
    }

    if ("status" in query.error && query.error.status === 0) {
      return { status: "offline" as const, query };
    }

    return { status: "error" as const, query };
  }

  return { status: "authenticated" as const, query };
}
