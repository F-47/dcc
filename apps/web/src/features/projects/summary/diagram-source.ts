import type { TArchitecture, TDataModel } from "@dcc/shared";

const PART_SHAPES: Record<TArchitecture["parts"][number]["kind"], [open: string, close: string]> = {
  app: ["[", "]"],
  module: ["(", ")"],
  storage: ["[(", ")]"],
  external: ["([", "])"],
};

const RELATION_LINES: Record<TDataModel["relations"][number]["type"], string> = {
  "one-to-one": "||--||",
  "one-to-many": "||--o{",
  "many-to-many": "}o--o{",
};

// The text was written by an AI from project files, so it must not be able to add Mermaid syntax.
function toPlainText(text: string) {
  return text.replace(/[^\p{L}\p{N} .,:/()_@+&-]/gu, " ").trim() || " ";
}

function toLabel(text: string) {
  return `"${toPlainText(text)}"`;
}

function toWord(text: string) {
  return (
    text
      .replace(/\W+/g, "_")
      .replace(/^(?=[\d_])/, "f")
      .replace(/_+$/, "") || "unknown"
  );
}

export function toArchitectureDiagram({ parts, links }: TArchitecture): string {
  const groups = [...new Set(parts.map(({ group }) => group))];
  const ids = new Map([
    ...groups.map((group, index) => [group, `g${index}`] as const),
    ...parts.map(({ name }, index) => [name, `p${index}`] as const),
  ]);

  const partLines = groups.flatMap((group, groupIndex) => {
    const lines = parts.flatMap((part, index) => {
      const [open, close] = PART_SHAPES[part.kind];
      return part.group === group ? [`p${index}${open}${toLabel(part.name)}${close}`] : [];
    });

    return group ? [`subgraph g${groupIndex}[${toLabel(group)}]`, ...lines, "end"] : lines;
  });

  const linkLines = links.flatMap(({ from, to, label }) => {
    const [source, target] = [ids.get(from), ids.get(to)];
    if (!source || !target) return [];

    return [`${source} -->${label ? `|${toLabel(label)}|` : ""} ${target}`];
  });

  return ["flowchart TB", ...partLines, ...linkLines].join("\n");
}

export function toDataModelDiagram({ entities, relations }: TDataModel): string {
  const ids = new Map(entities.map(({ name }, index) => [name, `e${index}`]));

  const entityLines = entities.flatMap(({ name, fields }, index) => [
    `e${index}[${toLabel(name)}] {`,
    ...fields.map((field) => `${toWord(field.type)} ${toWord(field.name)} ${field.keys.join(", ")}`),
    "}",
  ]);

  const relationLines = relations.flatMap(({ from, to, type, label }) => {
    const [source, target] = [ids.get(from), ids.get(to)];
    if (!source || !target) return [];

    return [`${source} ${RELATION_LINES[type]} ${target} : ${toLabel(label)}`];
  });

  return ["erDiagram", ...entityLines, ...relationLines].join("\n");
}
