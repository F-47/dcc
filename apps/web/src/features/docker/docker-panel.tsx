import { AlertCircle, Container, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import type { TDockerOverview, TDockerPort, TDockerService } from "@deveye/shared";
import CopyTextButton from "@/components/copy-text-button";
import RefreshButton from "@/components/refresh-button";
import { Skeleton } from "@/components/ui/skeleton";
import { describeApiError } from "@/services/api/axios";
import { useGetDockerOverview } from "@/services/docker";
import { pluralize } from "@/utils/pluralize";
import DockerStateBadge from "./docker-state-badge";

const ENGINE_NOTICES: Record<"missing" | "stopped", string> = {
  missing: "Docker isn't installed or isn't in PATH, so container state can't be read.",
  stopped: "Docker isn't running. Start Docker Desktop to see the state of these services.",
};

const STACK_COMMANDS = ["docker compose up -d", "docker compose down", "docker compose logs -f"];

const NON_HTTP_PORTS = new Set([1433, 1521, 2181, 3306, 5432, 5672, 6379, 9042, 9092, 11211, 27017]);

function stackCommands(composeFile: string) {
  const folderEnd = composeFile.lastIndexOf("/");

  if (folderEnd === -1) return STACK_COMMANDS;

  return STACK_COMMANDS.map((command) => `cd ${composeFile.slice(0, folderEnd)} && ${command}`);
}

type Props = {
  projectId: string;
};

function DockerPanel({ projectId }: Props) {
  const query = useGetDockerOverview(projectId);

  if (query.isPending) return <Skeleton className="h-32 rounded-xl" />;

  if (query.isError) {
    return (
      <Notice tone="error">
        {describeApiError(query.error, "Something went wrong while reading this project's Docker setup.")}
      </Notice>
    );
  }

  const docker = query.data;

  if (!docker.composeFile && docker.dockerfiles.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-foreground text-lg font-semibold">Docker</h2>
          <p className="text-muted-foreground text-sm">{describeSource(docker)}</p>
        </div>

        <RefreshButton size="sm" isRefreshing={query.isFetching} onRefresh={() => query.refetch()} />
      </div>

      {docker.dockerfiles.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {docker.dockerfiles.map((file) => (
            <li key={file}>
              <code className="bg-muted rounded px-1.5 py-0.5 text-xs">{file}</code>
            </li>
          ))}
        </ul>
      )}

      {docker.composeFile && (
        <div className="flex flex-wrap gap-2">
          {stackCommands(docker.composeFile).map((command) => (
            <CopyTextButton key={command} text={command} copiedTitle="Command copied" />
          ))}
        </div>
      )}

      {docker.pendingEnvTemplate && (
        <Notice tone="warning">
          <span className="block">
            There's a <code>{docker.pendingEnvTemplate}</code> but no <code>.env</code>, so services may start with
            missing settings.
          </span>
          <span className="mt-2 block">
            <CopyTextButton text={`cp ${docker.pendingEnvTemplate} .env`} copiedTitle="Command copied" />
          </span>
        </Notice>
      )}

      {docker.engine && docker.engine !== "running" && <Notice tone="warning">{ENGINE_NOTICES[docker.engine]}</Notice>}

      {docker.configError && (
        <Notice tone="error">
          Docker couldn't read <code>{docker.composeFile}</code>: {docker.configError}
        </Notice>
      )}

      {docker.services.length > 0 && (
        <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-xl border">
          {docker.services.map((service) => (
            <ServiceRow key={service.name} service={service} showState={docker.engine === "running"} />
          ))}
        </ul>
      )}
    </section>
  );
}

function describeSource({ composeFile, dockerfiles, services }: TDockerOverview) {
  const found = pluralize(dockerfiles.length, "Dockerfile");

  if (!composeFile) return `${found} found, but no compose file.`;

  return `${pluralize(services.length, "service")} in ${composeFile}${dockerfiles.length > 0 ? `, plus ${found}` : ""}.`;
}

type ServiceRowProps = {
  service: TDockerService;
  showState: boolean;
};

function ServiceRow({ service, showState }: ServiceRowProps) {
  const columns = showState ? "md:grid-cols-[110px_minmax(0,1fr)_minmax(0,1fr)]" : "md:grid-cols-2";

  return (
    <li className={`flex flex-col gap-3 px-5 py-4 md:grid md:items-center md:gap-4 ${columns}`}>
      {showState && (
        <div>
          <DockerStateBadge service={service} />
        </div>
      )}

      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{service.name}</p>
        <p className="text-muted-foreground truncate font-mono text-xs">
          {service.image ?? "built from source"}
          {service.image && service.isBuilt && " · built"}
          {service.profiles.length > 0 && ` · profile ${service.profiles.join(", ")}`}
        </p>
        {service.connectionUrl && (
          <div className="mt-2">
            <CopyTextButton text={service.connectionUrl} copiedTitle="Connection URL copied" />
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs md:justify-end">
        {service.ports.length === 0 ? (
          <span className="text-muted-foreground">No ports</span>
        ) : (
          service.ports.map((port) => (
            <PortLabel key={`${port.target}-${port.published}-${port.protocol}`} port={port} />
          ))
        )}
      </div>
    </li>
  );
}

function PortLabel({ port }: { port: TDockerPort }) {
  const protocol = port.protocol === "tcp" ? "" : `/${port.protocol}`;

  if (!port.published) {
    return (
      <span className="text-muted-foreground font-mono">
        {port.target}
        {protocol} (internal)
      </span>
    );
  }

  if (port.takenBy) {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-amber-700 dark:text-amber-400">
        <AlertCircle className="size-3" />
        localhost:{port.published} is taken by {port.takenBy}
      </span>
    );
  }

  if (port.protocol !== "tcp" || NON_HTTP_PORTS.has(port.target)) {
    return (
      <span className="font-mono">
        localhost:{port.published} → {port.target}
        {protocol}
      </span>
    );
  }

  return (
    <a
      href={`http://localhost:${port.published}`}
      target="_blank"
      rel="noreferrer"
      className="text-primary inline-flex items-center gap-1 font-mono hover:underline"
    >
      localhost:{port.published} → {port.target}
      {protocol}
      <ExternalLink className="size-3" />
    </a>
  );
}

type NoticeProps = {
  tone: "warning" | "error";
  children: ReactNode;
};

function Notice({ tone, children }: NoticeProps) {
  const Icon = tone === "error" ? AlertCircle : Container;
  const styles =
    tone === "error"
      ? "border-destructive/20 bg-destructive/5 text-destructive"
      : "border-amber-500/20 bg-amber-500/5 text-amber-700 dark:text-amber-400";

  return (
    <div className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${styles}`}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <p>{children}</p>
    </div>
  );
}

export default DockerPanel;
