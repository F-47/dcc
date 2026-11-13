import PageTitle from "@/hooks/use-page-title";
import { Outlet } from "react-router";

export default function RootLayout() {
  return (
    <>
      <PageTitle />
      <Outlet />
    </>
  );
}
