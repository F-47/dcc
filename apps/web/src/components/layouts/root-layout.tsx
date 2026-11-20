import { Outlet, ScrollRestoration } from "react-router";
import { usePageTitle } from "@/hooks/use-page-title";

function RootLayout() {
  usePageTitle();

  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}

export default RootLayout;
