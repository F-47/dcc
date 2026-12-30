import type { TProjectWorkspace } from "@deveye/shared";

export type TTestScript = {
  workspacePath: string;
  workspaceName: string;
  script: string;
  command: string;
};

const TEST_NAME = /^test($|[:.-])/i;
const NEVER_FINISHES = /watch|debug|inspect|\bui\b|\bopen\b/i;
const NPM_PLACEHOLDER = "no test specified";

export function findTestScripts(workspaces: TProjectWorkspace[]): TTestScript[] {
  return workspaces.flatMap((workspace) =>
    workspace.scripts
      .filter(
        ({ name, command }) =>
          TEST_NAME.test(name) &&
          !NEVER_FINISHES.test(name) &&
          !/--(watch|inspect)/.test(command) &&
          !command.includes(NPM_PLACEHOLDER),
      )
      .map(({ name, command }) => ({
        workspacePath: workspace.path,
        workspaceName: workspace.name,
        script: name,
        command,
      })),
  );
}
