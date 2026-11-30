export type TDockerEngine = "missing" | "stopped" | "running";

export type TDockerServiceState =
  "not-created" | "created" | "running" | "paused" | "restarting" | "removing" | "exited" | "dead";

export type TDockerPort = {
  target: number;
  published: number | null;
  protocol: string;
  takenBy: string | null;
};

export type TDockerService = {
  name: string;
  image: string | null;
  isBuilt: boolean;
  state: TDockerServiceState;
  health: string | null;
  ports: TDockerPort[];
  profiles: string[];
  connectionUrl: string | null;
};

export type TDockerOverview = {
  composeFile: string | null;
  hasDockerfile: boolean;
  pendingEnvTemplate: string | null;
  engine: TDockerEngine | null;
  configError: string | null;
  services: TDockerService[];
};
