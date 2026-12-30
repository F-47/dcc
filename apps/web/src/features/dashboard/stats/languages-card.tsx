import { Code } from "lucide-react";
import type { TLanguageCount } from "@deveye/shared";
import StatCard from "./stat-card";

type Props = {
  languages: TLanguageCount[];
};

function LanguagesCard({ languages }: Props) {
  const highest = Math.max(...languages.map(({ count }) => count));

  return (
    <StatCard title="Languages" icon={Code}>
      {languages.length > 0 ? (
        <ul className="space-y-2">
          {languages.map(({ language, count }) => (
            <li key={language} className="grid grid-cols-[6rem_1fr_auto] items-center gap-3 text-sm">
              <span className="truncate">{language}</span>
              <span className="bg-muted h-2 overflow-hidden rounded-full">
                <span
                  className="bg-primary block h-full rounded-full"
                  style={{ width: `${(count / highest) * 100}%` }}
                />
              </span>
              <span className="text-muted-foreground tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">No languages detected yet.</p>
      )}
    </StatCard>
  );
}

export default LanguagesCard;
