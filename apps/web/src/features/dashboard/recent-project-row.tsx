import { cn } from "cn";
import { ChevronRight, FolderGit2, GitBranch, ListTodo, Server, type LucideIcon } from "lucide-react";
import { Link } from "react-router";
import type { TGetProject } from "@deveye/shared";
import ProjectGitAccountLabel from "@/components/project-git-account-label";
import StackBadges from "@/components/stack-badges";
import { Button } from "@/components/ui/button";
import MissingFolderBadge from "@/features/projects/missing-folder-badge";
import { formatRelativeTime } from "@/utils/date";
import { getProjectTone } from "@/utils/tone";

type Props = {
  project: TGetProject;
};

const SHORTCUTS: Array<{ label: string; path: string; icon: LucideIcon }> = [
  { label: "Git", path: "git", icon: GitBranch },
  { label: "Todos", path: "todos", icon: ListTodo },
  { label: "Dev servers", path: "dev-servers", icon: Server },
];

function RecentProjectRow({ project }: Props) {
  const basePath = `/projects/${project.id}`;

  return (
    <li className="group hover:bg-accent/50 relative isolate flex items-center gap-4 px-4 py-3 transition-colors">
      <div className={cn("shrink-0 rounded-lg border p-2", getProjectTone(project.id))}>
        <FolderGit2 className="size-4" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{project.name}</p>
        <p className="text-muted-foreground truncate font-mono text-xs" title={project.path}>
          {project.path}
        </p>
      </div>

      {project.folderMissing ? (
        <MissingFolderBadge />
      ) : (
        <StackBadges
          stack={project.metadata}
          appCount={project.packages.length}
          maxItems={2}
          className="hidden lg:flex"
        />
      )}

      <ProjectGitAccountLabel project={project} className="hidden w-36 shrink-0 md:flex" />

      <span className="text-muted-foreground hidden w-28 shrink-0 text-right text-xs sm:block">
        {project.lastOpenedAt ? formatRelativeTime(project.lastOpenedAt) : "Never opened"}
      </span>

      <div className="relative z-20 flex shrink-0 items-center gap-1">
        {SHORTCUTS.map(({ label, path, icon: Icon }) => (
          <Button
            key={path}
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:bg-primary/10 hover:text-primary size-8"
            nativeButton={false}
            render={<Link to={`${basePath}/${path}`} aria-label={`${label} for ${project.name}`} title={label} />}
          >
            <Icon className="size-4" />
          </Button>
        ))}
      </div>

      <ChevronRight className="text-muted-foreground group-hover:text-primary size-4 shrink-0 transition-[color,transform] group-hover:translate-x-0.5" />

      <Link to={basePath} className="absolute inset-0 z-10" aria-label={`Open ${project.name}`} />
    </li>
  );
}

export default RecentProjectRow;
