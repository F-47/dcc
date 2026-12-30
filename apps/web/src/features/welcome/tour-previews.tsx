import { cn } from "cn";
import { Check, FlaskConical, GitPullRequest, Rocket } from "lucide-react";
import type { ReactNode } from "react";

function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("bg-card flex items-center gap-2 rounded-lg border px-3 py-2", className)}>{children}</div>;
}

function Dot({ className }: { className: string }) {
  return <span className={cn("size-2 shrink-0 rounded-full", className)} />;
}

export function ProjectPreview() {
  return (
    <Row className="flex-wrap">
      <span className="mr-auto font-medium">my-shop</span>
      {["TypeScript", "React", "pnpm", "3 changes"].map((label) => (
        <span key={label} className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs">
          {label}
        </span>
      ))}
    </Row>
  );
}

export function TerminalsPreview() {
  const terminals = [
    { name: "Claude Code", status: "Working", dot: "bg-amber-500" },
    { name: "Codex", status: "Needs you", dot: "bg-destructive ring-destructive/30 ring-3" },
    { name: "OpenCode", status: "Finished", dot: "bg-sky-500 ring-3 ring-sky-500/30" },
  ];

  return terminals.map(({ name, status, dot }) => (
    <Row key={name}>
      <Dot className={dot} />
      <span className="font-medium">{name}</span>
      <span className="text-muted-foreground ml-auto text-xs">{status}</span>
    </Row>
  ));
}

export function ServersPreview() {
  const servers = [
    { name: "web", port: "localhost:5173" },
    { name: "api", port: "localhost:3000" },
  ];

  return servers.map(({ name, port }) => (
    <Row key={name}>
      <Dot className="bg-success" />
      <span className="font-medium">{name}</span>
      <span className="text-muted-foreground ml-auto font-mono text-xs">{port}</span>
    </Row>
  ));
}

export function AccountsPreview() {
  const accounts = [
    { project: "client-website", account: "work" },
    { project: "my-blog", account: "personal" },
  ];

  return accounts.map(({ project, account }) => (
    <Row key={project}>
      <span className="font-medium">{project}</span>
      <Check className="text-success ml-auto size-4" />
      <span className="text-muted-foreground text-xs">{account} account</span>
    </Row>
  ));
}

export function CustomizePreview() {
  const buttons = [
    { label: "Run tests", icon: FlaskConical },
    { label: "Git pull", icon: GitPullRequest },
    { label: "Deploy", icon: Rocket },
  ];

  return (
    <>
      <Row>“Make it calmer, hide SSH and add my three commands”</Row>
      <Row className="flex-wrap gap-4">
        {buttons.map(({ label, icon: Icon }) => (
          <span key={label} className="flex items-center gap-1.5 text-xs">
            <Icon className="text-primary size-3.5" />
            {label}
          </span>
        ))}
      </Row>
    </>
  );
}
