import type { TArchitecture } from "@deveye/shared";

type TPart = TArchitecture["parts"][number];

export type TPartKind = TPart["kind"];

const KIND_TITLES: Record<TPartKind, string> = {
  app: "Apps",
  module: "Modules",
  storage: "Storage",
  external: "External services",
};

// Parts of one app or process stay together. The rest are grouped by what they are.
export function groupParts(parts: TPart[]) {
  const groups = new Map<string, { title: string; parts: TPart[] }>();

  for (const part of parts) {
    const key = part.group ? `group:${part.group}` : `kind:${part.kind}`;
    const group = groups.get(key) ?? { title: part.group ?? KIND_TITLES[part.kind], parts: [] };

    group.parts.push(part);
    groups.set(key, group);
  }

  return [...groups].map(([key, group]) => ({ key, ...group }));
}
