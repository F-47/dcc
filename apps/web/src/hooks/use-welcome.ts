import { useState } from "react";
import { useSearchParams } from "react-router";

const SEEN_KEY = "deveye.welcome_seen";
const SHOW_PARAM = "welcome";

export const SHOW_WELCOME_LINK = `/?${SHOW_PARAM}`;

export function useWelcome() {
  const [isSeen, setIsSeen] = useState(() => localStorage.getItem(SEEN_KEY) !== null);
  const [searchParams, setSearchParams] = useSearchParams();
  const isRequested = searchParams.has(SHOW_PARAM);

  const markSeen = () => {
    localStorage.setItem(SEEN_KEY, "yes");
    setIsSeen(true);
  };

  const close = () => {
    markSeen();
    if (isRequested) setSearchParams({}, { replace: true });
  };

  return { isOpen: !isSeen || isRequested, markSeen, close };
}
