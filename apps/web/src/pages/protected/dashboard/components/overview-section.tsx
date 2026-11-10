import { Card, CardContent } from "@/components/ui/card";
import { Activity, FolderGit2, GitBranch, Terminal } from "lucide-react";

type Props = {
  projectsLength: number;
};

function OverviewSection({ projectsLength = 0 }: Props) {
  const stats = [
    {
      label: "Projects",
      value: projectsLength,
      description: "Registered projects",
      icon: FolderGit2,
    },
    {
      label: "Processes",
      value: "—",
      description: "Running processes",
      icon: Activity,
    },
    {
      label: "Git branches",
      value: "—",
      description: "Active branches",
      icon: GitBranch,
    },
    {
      label: "Terminal sessions",
      value: "—",
      description: "Active sessions",
      icon: Terminal,
    },
  ];

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Overview</h2>
        <p className="text-muted-foreground text-sm">Your workspace at a glance.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-start justify-between p-5">
              <div className="space-y-2">
                <p className="text-muted-foreground text-sm">{stat.label}</p>
                <p className="text-2xl font-semibold tracking-tight">{stat.value}</p>
                <p className="text-muted-foreground text-xs">{stat.description}</p>
              </div>

              <div className="bg-muted/50 rounded-lg border p-2">
                <stat.icon className="text-muted-foreground size-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

export default OverviewSection;
