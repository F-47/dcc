import { useEffect } from "react";
import { useMatches } from "react-router";
import { setDocumentTitle } from "@/utils/document-title";

type TRouteHandle = {
  title?: string;
};

const APP_NAME = "DevEye";

export function usePageTitle() {
  const matches = useMatches();

  const title = matches.map((match) => (match.handle as TRouteHandle | undefined)?.title).findLast(Boolean);

  useEffect(() => {
    setDocumentTitle(title ? `${title} | ${APP_NAME}` : APP_NAME);
  }, [title]);
}
