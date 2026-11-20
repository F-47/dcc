import type { UseQueryResult } from "@tanstack/react-query";
import PageLoading from "./page-loading";
import QueryErrorState from "./query-error-state";

type Props = {
  query: Pick<UseQueryResult<unknown>, "isPending" | "error" | "refetch">;
  loadingLabel: string;
  errorTitle: string;
  errorFallback?: string;
  backTo?: { to: string; label: string };
};

function QueryFallback({ query, loadingLabel, errorTitle, errorFallback, backTo }: Props) {
  if (query.isPending) return <PageLoading label={loadingLabel} />;

  return (
    <QueryErrorState
      title={errorTitle}
      error={query.error}
      fallback={errorFallback}
      onRetry={() => void query.refetch()}
      backTo={backTo}
    />
  );
}

export default QueryFallback;
