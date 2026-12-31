import { cn } from "cn";
import { Link, NavLink, useLocation } from "react-router";
import Logo from "@/components/logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { TNavItem } from "./sidebar";

type Props = {
  items: TNavItem[];
  isVertical?: boolean;
};

function CompactNav({ items, isVertical = false }: Props) {
  const { pathname } = useLocation();

  const itemClass = (isActive: boolean) =>
    cn(
      "flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-sm whitespace-nowrap transition-colors",
      isActive
        ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
        : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
    );

  const content = ({ icon: Icon, label }: TNavItem) => (
    <>
      <Icon className="size-4 shrink-0" />
      <span className={isVertical ? "sr-only" : "sr-only @7xl:not-sr-only"}>{label}</span>
    </>
  );

  return (
    <div
      data-ui={isVertical ? "sidebar" : undefined}
      className={cn(
        "hidden items-center gap-1 lg:flex",
        isVertical
          ? "border-border bg-sidebar sticky top-0 h-[calc(100dvh-var(--status-bar-height))] w-(--navigation-width) shrink-0 flex-col overflow-y-auto border-r pb-3"
          : "min-w-0",
      )}
    >
      <Link
        to="/"
        aria-label="DevEye"
        className={cn("flex shrink-0 items-center justify-center", isVertical ? "h-14" : "mr-3")}
      >
        <Logo className="size-7" />
      </Link>

      <nav data-ui="menu" className={cn("flex items-center gap-1", isVertical && "flex-col")}>
        {items.map((item) =>
          item.children ? (
            <DropdownMenu key={item.href}>
              <DropdownMenuTrigger
                data-ui="menu-item"
                title={item.label}
                className={itemClass(item.children.some(({ href }) => href === pathname))}
              >
                {content(item)}
              </DropdownMenuTrigger>
              <DropdownMenuContent side={isVertical ? "right" : "bottom"} align="start" className="w-auto min-w-44">
                {item.children.map(({ label, href, icon: Icon }) => (
                  <DropdownMenuItem key={href} render={<Link to={href} />}>
                    <Icon />
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <NavLink
              data-ui="menu-item"
              key={item.href}
              to={item.href}
              end={item.end ?? true}
              title={item.label}
              className={({ isActive }) => itemClass(isActive)}
            >
              {content(item)}
            </NavLink>
          ),
        )}
      </nav>
    </div>
  );
}

export default CompactNav;
