import { useEffect } from "react";
import { useMatches } from "react-router";

type TRouteHandle = {
  title?: string;
};

const APP_NAME = "DCC";

export default function PageTitle() {
  const matches = useMatches();

  const title = [...matches]
    .reverse()
    .map((match) => (match.handle as TRouteHandle | undefined)?.title)
    .find(Boolean);

  useEffect(() => {
    document.title = title ? `${title} | ${APP_NAME}` : APP_NAME;
  }, [title]);

  return null;
}
