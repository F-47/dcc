import { useEffect } from "react";
import { useMatches } from "react-router";

type TRouteHandle = {
  title?: string;
};

const APP_NAME = "DCC";

export function usePageTitle() {
  const matches = useMatches();

  const title = matches.map((match) => (match.handle as TRouteHandle | undefined)?.title).findLast(Boolean);

  useEffect(() => {
    document.title = title ? `${title} | ${APP_NAME}` : APP_NAME;
  }, [title]);
}
