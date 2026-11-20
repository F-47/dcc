export type TPackageJson = {
  name?: string;
  packageManager?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  workspaces?: string[] | { packages?: string[] };
};

export type TDetectedPackage = {
  path: string;
  name: string | null;
  language: string | null;
  framework: string | null;
  buildTool: string | null;
  packageManager: string | null;
};

export type TProjectStack = {
  packageManager: string | null;
  framework: string | null;
  language: string | null;
  buildTool: string | null;
  isMonorepo: boolean;
  packages: TDetectedPackage[];
};
