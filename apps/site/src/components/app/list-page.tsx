import { Plus, type LucideIcon } from "lucide-react";
import { Badge, PageIntro, SmallButton, ToolIcon } from "./pieces";

export type TListPage = {
  icon: LucideIcon;
  category: string;
  title: string;
  description: string;
  action?: string;
  rowAction?: string;
  rows: { title: string; detail: string; badges?: string[]; tools?: string[] }[];
};

function ListPage({ icon, category, title, description, action, rowAction, rows }: TListPage) {
  return (
    <div className="space-y-4 font-[Inter_Variable] text-sm">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageIntro icon={icon} category={category} title={title} description={description} />
        {action && (
          <SmallButton variant="primary" className="h-8 text-sm">
            <Plus /> {action}
          </SmallButton>
        )}
      </div>
      <ul className="border-line bg-panel divide-line divide-y rounded-xl border">
        {rows.map(({ title, detail, badges = [], tools = [] }) => (
          <li key={title} className="flex items-center gap-3 px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{title}</p>
              <p className="text-dim truncate text-xs">{detail}</p>
            </div>
            <span className="flex gap-2 max-sm:hidden">
              {badges.map((badge) => (
                <Badge key={badge} tone="outline">
                  {badge}
                </Badge>
              ))}
            </span>
            {tools.map((tool) => (
              <ToolIcon key={tool} tool={tool} />
            ))}
            {rowAction && <SmallButton>{rowAction}</SmallButton>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ListPage;
