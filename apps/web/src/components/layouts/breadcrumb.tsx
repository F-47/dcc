import { cn } from "cn";
import { Fragment } from "react";
import { Link } from "react-router";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export type TBreadcrumbItem = {
  label: string;
  href?: string;
};

type Props = {
  items: TBreadcrumbItem[];
};

function AppBreadcrumb({ items }: Props) {
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {items.map((item, index) => (
          <Fragment key={`${item.label}-${index}`}>
            {index > 0 && (
              <BreadcrumbSeparator className={cn("shrink-0", index < items.length - 1 && "hidden @3xl:flex")} />
            )}

            <BreadcrumbItem
              className={cn(
                "whitespace-nowrap",
                index === items.length - 1 ? "min-w-0" : "shrink-0",
                index < items.length - 2 && "hidden @3xl:inline-flex",
              )}
            >
              {item.href ? (
                <BreadcrumbLink render={<Link to={item.href} />} className="truncate">
                  {item.label}
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage className="truncate">{item.label}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

export default AppBreadcrumb;
