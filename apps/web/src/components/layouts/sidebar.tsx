import { cn } from "cn";
import { ChevronDown, Menu, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type Props = {
  children: ReactNode;
};

function SidebarLogo({ children }: { children?: ReactNode }) {
  return (
    <div className="border-border flex h-14 shrink-0 items-center justify-between gap-2 border-b px-5">
      <Link to="/" className="text-foreground flex items-center gap-2 font-semibold">
        <img src="/favicon.svg" alt="" className="size-6" />
        DCC
      </Link>
      {children}
    </div>
  );
}

function Sidebar({ children }: Props) {
  return (
    <aside className="border-border bg-sidebar sticky top-0 hidden h-dvh w-64 shrink-0 flex-col overflow-y-auto border-r lg:flex">
      <SidebarLogo />
      {children}
    </aside>
  );
}

export default Sidebar;

type SidebarSheetProps = {
  children: ReactNode;
  status: ReactNode;
  footer: ReactNode;
};

export function SidebarSheet({ children, status, footer }: SidebarSheetProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger
        render={<Button variant="ghost" size="icon" className="-ml-2 shrink-0 lg:hidden" aria-label="Open menu" />}
      >
        <Menu />
      </SheetTrigger>
      <SheetContent
        side="left"
        className="bg-sidebar gap-0 overflow-y-auto"
        onClick={(event) => (event.target as Element).closest("a") && setIsOpen(false)}
      >
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SidebarLogo>
          <div className="mr-8 [&_.sr-only]:not-sr-only [&_button]:h-7 [&_button]:gap-1.5 [&_button]:rounded-full [&_button]:px-2.5 [&_button]:text-xs [&_button]:font-normal [&_button_svg]:size-3.5">
            {status}
          </div>
        </SidebarLogo>
        {children}
        <div className="border-border text-muted-foreground [&_button:hover]:bg-sidebar-accent/60 [&_button:hover]:text-foreground shrink-0 space-y-1 border-t p-3 text-sm [&_.sr-only]:not-sr-only [&_button]:h-9 [&_button]:w-full [&_button]:justify-start [&_button]:gap-3 [&_button]:rounded-lg [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-3 [&_button]:font-normal dark:[&_button]:bg-transparent [&_button_svg]:size-4">
          {footer}
        </div>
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
