import type { TAliasShell } from "@deveye/shared";

export type TShellGroup = { name: string; shells: TAliasShell[]; isOn: boolean; isCurrent: boolean };

// PowerShell also runs the .cmd files that DevEye puts on PATH for cmd, so separate switches wouldn't be true.
export function groupShells(shells: TAliasShell[]): TShellGroup[] {
  const hasCmd = shells.some(({ id }) => id === "cmd");
  const isShared = ({ id }: TAliasShell) => hasCmd && ["cmd", "pwsh", "powershell"].includes(id);
  const shared = shells.filter(isShared);

  return [
    ...(shared.length > 1
      ? [toGroup("PowerShell and cmd", shared)]
      : shared.map((shell) => toGroup(shell.name, [shell]))),
    ...shells.filter((shell) => !isShared(shell)).map((shell) => toGroup(shell.name, [shell])),
  ];
}

function toGroup(name: string, shells: TAliasShell[]): TShellGroup {
  return {
    name,
    shells,
    isOn: shells.some(({ isOn }) => isOn),
    isCurrent: shells.every(({ isOn, isCurrent }) => isOn && isCurrent),
  };
}
