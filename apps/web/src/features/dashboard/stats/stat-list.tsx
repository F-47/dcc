import { Link } from "react-router";

export type TStatListRow = {
  key: number;
  to: string;
  title: string;
  detail: string;
};

type Props = {
  rows: TStatListRow[];
  total: number;
  empty: string;
};

function StatList({ rows, total, empty }: Props) {
  if (rows.length === 0) return <p className="text-muted-foreground text-sm">{empty}</p>;

  return (
    <div className="space-y-1">
      <ul className="-mx-2">
        {rows.map((row) => (
          <li key={row.key}>
            <Link to={row.to} className="hover:bg-accent/50 flex flex-col rounded-md px-2 py-1.5 transition-colors">
              <span className="truncate text-sm font-medium">{row.title}</span>
              <span className="text-muted-foreground truncate text-xs">{row.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
      {total > rows.length && <p className="text-muted-foreground text-xs">and {total - rows.length} more</p>}
    </div>
  );
}

export default StatList;
