export type TDockerEngine = "missing" | "stopped" | "running";

export type TDockerServiceState =
  "not-created" | "created" | "running" | "paused" | "restarting" | "removing" | "exited" | "dead";

export type TDockerPort = {
  target: number;
  published: number | null;
  protocol: string;
};

export type TDockerService = {
  name: string;
  image: string | null;
  isBuilt: boolean;
  state: TDockerServiceState;
  health: string | null;
  ports: TDockerPort[];
};

export type TDockerOverview = {
  composeFile: string | null;
  hasDockerfile: boolean;
  engine: TDockerEngine | null;
  configError: string | null;
  services: TDockerService[];
};
