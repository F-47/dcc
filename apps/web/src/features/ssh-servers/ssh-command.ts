import type { TSshServerPayload } from "@deveye/shared";

type TSshCommand = {
  fields: Partial<Omit<TSshServerPayload, "name">>;
  ignored: string[];
};

const FLAGS_WITH_VALUE = "BbcDEeFIiJLlmOoPpQRSWw";

export function parseSshCommand(text: string): TSshCommand | null {
  const words = (text.trim().match(/(?:"[^"]*"|'[^']*'|[^\s"'])+/g) ?? []).map((word) => word.replace(/["']/g, ""));
  if (words[0] === "$") words.shift();

  const isCommand = /^ssh(\.exe)?$/i.test(words[0] ?? "");
  if (isCommand) words.shift();
  else if (words.length !== 1 || !/^ssh:\/\/|@/.test(words[0])) return null;

  const fields: TSshCommand["fields"] = {};
  const ignored: string[] = [];

  while (words.length > 0) {
    const word = words.shift()!;

    if (word === "--") continue;
    if (word.startsWith("-")) {
      readFlags(word.slice(1), words, fields, ignored);
      continue;
    }
    if (fields.host) {
      ignored.push([word, ...words].join(" "));
      break;
    }
    Object.assign(fields, readDestination(word));
  }

  return fields.host ? { fields, ignored } : null;
}

function readFlags(flags: string, words: string[], fields: TSshCommand["fields"], ignored: string[]) {
  for (let index = 0; index < flags.length; index++) {
    const flag = flags[index];
    if (!FLAGS_WITH_VALUE.includes(flag)) {
      ignored.push(`-${flag}`);
      continue;
    }

    const value = flags.slice(index + 1) || words.shift() || "";
    if (flag === "p") fields.port = Number(value);
    else if (flag === "i") fields.keyPath = value;
    else if (flag === "l") fields.username = value;
    else ignored.push(`-${flag} ${value}`);
    return;
  }
}

function readDestination(destination: string): TSshCommand["fields"] {
  const isUrl = destination.startsWith("ssh://");
  const address = destination.replace(/^ssh:\/\//, "").replace(/\/$/, "");
  const at = address.lastIndexOf("@");
  const [, host, port] = (isUrl && /^(.*?)(?::(\d+))?$/.exec(address.slice(at + 1))) || [null, address.slice(at + 1)];

  return {
    host: host.replace(/^\[|\]$/g, ""),
    ...(at > 0 && { username: address.slice(0, at) }),
    ...(port && { port: Number(port) }),
  };
}
