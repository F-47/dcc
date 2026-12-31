import { cn } from "cn";
import { ChevronDown, Menu, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import Logo from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type Props = {
  children: ReactNode;
};

function SidebarLogo() {
  return (
    <div data-tauri-drag-region="deep" className="border-border flex h-14 shrink-0 items-center border-b px-5">
      <Link to="/" className="text-foreground flex items-center gap-2 font-semibold">
        <Logo className="size-7" />
        DevEye
      </Link>
    </div>
  );
}

function Sidebar({ children }: Props) {
  return (
    <aside
      data-ui="sidebar"
      className="border-border bg-sidebar sticky top-0 hidden h-[calc(100dvh-var(--status-bar-height))] w-64 shrink-0 flex-col overflow-y-auto border-r lg:flex"
    >
      <SidebarLogo />
      {children}
    </aside>
  );
}

export default Sidebar;

type SidebarSheetProps = Props & { isAlwaysShown: boolean };

export function SidebarSheet({ children, isAlwaysShown }: SidebarSheetProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className={cn("-ml-2 shrink-0", !isAlwaysShown && "lg:hidden")}
            aria-label="Open menu"
          />
        }
      >
        <Menu />
      </SheetTrigger>
      <SheetContent
        side="left"
        className="gap-0 overflow-y-auto bg-(--sidebar)"
        onClick={(event) => (event.target as Element).closest("a") && setIsOpen(false)}
      >
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SidebarLogo />
        {children}
      </SheetContent>
    </Sheet>
  );
}

type SidebarNavLinkProps = {
  label: string;
  href: string;
  icon: LucideIcon;
  end?: boolean;
};

export function SidebarNavLink({ label, href, icon: Icon, end = true }: SidebarNavLinkProps) {
  return (
    <NavLink
      data-ui="menu-item"
      to={href}
      end={end}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
            : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
        )
      }
    >
      <Icon className="size-4" />
      {label}
    </NavLink>
  );
}

export type TNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  end?: boolean;
  children?: TNavItem[];
};

export function SidebarNavItem({ item }: { item: TNavItem }) {
  const location = useLocation();
  const hasChildren = Boolean(item.children?.length);

  const isChildActive = Boolean(item.children?.some((child) => location.pathname === child.href));

  const [isOpen, setIsOpen] = useState(isChildActive);
  const [wasChildActive, setWasChildActive] = useState(isChildActive);
  const Icon = item.icon;

  if (isChildActive !== wasChildActive) {
    setWasChildActive(isChildActive);
    if (isChildActive) setIsOpen(true);
  }

  if (!hasChildren) {
    return <SidebarNavLink label={item.label} href={item.href} icon={item.icon} end={item.end} />;
  }

  return (
    <div>
      <button
        type="button"
        data-ui="menu-item"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        className={cn(
          "flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors",
          isChildActive
            ? "text-foreground font-medium"
            : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
        )}
      >
        <span className="flex items-center gap-3">
          <Icon className="size-4" />
          {item.label}
        </span>

        <ChevronDown className={cn("size-4 transition-transform", isOpen && "rotate-180")} />
      </button>

      {isOpen && (
        <div className="border-border mt-1 ml-5 space-y-1 border-l pl-3">
          {item.children!.map((child) => (
            <SidebarNavItem key={child.href} item={child} />
          ))}
        </div>
      )}
    </div>
  );
}
