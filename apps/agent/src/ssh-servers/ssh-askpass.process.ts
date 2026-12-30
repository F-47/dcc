import { isAbsolute } from 'node:path';
import {
  SESSION_ENV,
  TOKEN_ENV,
} from '../agent-terminals/alerts/alert-tokens.js';

const url = process.env.DEVEYE_SSH_PROMPT_URL;

// ssh starts Node by its full path, with its question as the only argument. The server writes part of
// that question, so it must never be left for Node to run, even when it names a file. A proxy command
// such as "node proxy.js" loads this file too and runs as usual.
if (url && process.argv.length === 2 && isAbsolute(process.argv0)) {
  await answerSsh(url).catch(() => process.exit(1));
}

async function answerSsh(promptUrl: string): Promise<void> {
  const text = readQuestion();

  if (process.env.SSH_ASKPASS_PROMPT === 'none') {
    process.stderr.write(`${text}\n`, () => process.exit(0));
    return;
  }

  const response = await fetch(promptUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-deveye-terminal': process.env[SESSION_ENV] ?? '',
      'x-deveye-terminal-token': process.env[TOKEN_ENV] ?? '',
    },
    body: JSON.stringify({
      text: text.slice(0, 4_000),
      kind:
        process.env.SSH_ASKPASS_PROMPT === 'confirm' || text.includes('(yes/no')
          ? 'confirm'
          : 'secret',
    }),
  });
  if (!response.ok) process.exit(1);

  const { data } = (await response.json()) as { data: { answer: string } };
  process.stdout.write(`${data.answer}\n`, () => process.exit(0));
  await new Promise(() => {});
}

// process.argv holds the question rewritten as a file path.
function readQuestion(): string {
  // Without this, the report looks up host names, which can be slow.
  Object.assign(process.report, { excludeNetwork: true });
  const { header } = process.report.getReport() as {
    header: { commandLine: string[] };
  };

  return header.commandLine.at(-1)!;
}
