import type { TAiToolId } from "./tools.js";

export type TPermissionScope = "managed" | "user" | "project" | "local" | "system";

export type TPermissionEffect = "allow" | "ask" | "deny";

type TPermissionSource = {
  tool: TAiToolId;
  scope: TPermissionScope;
  configPath: string;
  waitsForTrust: boolean;
};

export type TPermissionSetting = TPermissionSource & {
  setting: string;
  value: string;
};

export type TPermissionRule = TPermissionSource & {
  effect: TPermissionEffect;
  rule: string;
  agent?: string;
};

export type TPermissionHook = TPermissionSource & {
  event: string;
  matcher: string;
  type: string;
  target: string;
};

export type TAiPermissions = {
  settings: TPermissionSetting[];
  rules: TPermissionRule[];
  hooks: TPermissionHook[];
  unreadableFiles: string[];
};
