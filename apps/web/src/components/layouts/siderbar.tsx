import { cn } from "cn";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";

type Props = {
  children: ReactNode;
};

function Sidebar({ children }: Props) {
  return (
    <aside className="border-paper-line bg-paper-subtle hidden h-full w-64 shrink-0 flex-col overflow-y-auto border-r lg:flex">
      <div className="border-paper-line flex h-14 shrink-0 items-center border-b px-5">
        <Link to="/" className="text-ink flex items-center gap-2 font-semibold">
          dcc
        </Link>
      </div>

      {children}
    </aside>
  );
}

export default Sidebar;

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
            ? "bg-paper-subtle text-ink font-medium"
            : "text-muted-foreground hover:bg-paper-subtle hover:text-ink",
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
  children?: TNavItem[];
};

export function SidebarNavItem({ item }: { item: TNavItem }) {
  const location = useLocation();
  const hasChildren = Boolean(item.children?.length);

  const isChildActive = Boolean(item.children?.some((child) => location.pathname === child.href));

  const [isOpen, setIsOpen] = useState(isChildActive);
  const Icon = item.icon;

  useEffect(() => {
    if (isChildActive) {
      setIsOpen(true);
    }
  }, [isChildActive]);

  if (!hasChildren) {
    return <SidebarNavLink label={item.label} href={item.href} icon={item.icon} />;
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        className={cn(
          "flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors",
          isChildActive ? "text-ink font-medium" : "text-muted-foreground hover:bg-paper-subtle hover:text-ink",
        )}
      >
        <span className="flex items-center gap-3">
          <Icon className="size-4" />
          {item.label}
        </span>

        <ChevronDown className={cn("size-4 transition-transform", isOpen && "rotate-180")} />
      </button>

      {isOpen && (
        <div className="border-paper-line mt-1 ml-5 space-y-1 border-l pl-3">
          {item.children!.map((child) => (
            <SidebarNavItem key={child.href} item={child} />
          ))}
        </div>
      )}
    </div>
  );
}
