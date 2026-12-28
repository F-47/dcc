// The Program Status Protocol (OSC 7501): a program tells the terminal whether it is working or waiting.
// https://www.superlogical.com/rex/docs/build/program-status

const STATES = ['idle', 'working', 'done', 'blocked', 'error'] as const;

export type TProgramState = (typeof STATES)[number];

export type TProgramStatus = {
  isAsking: boolean;
  state?: TProgramState | null;
};

export const STATUS_REPLY = `\x1b]7501;?:states=${STATES.join(',')}:kinds=permission,question,auth\x1b\\`;

export const REPORT_LIMIT = 4_096;

const REPORTS =
  // eslint-disable-next-line no-control-regex -- matches the escape sequence of a report
  /\x1b\]7501;([^\x07\x1b]*)(?:\x07|\x1b\\)/g;

// `text` ends with the new output and starts with some of the old, because a report can be split over two chunks.
export function readProgramStatus(
  text: string,
  newLength: number,
): TProgramStatus {
  const status: TProgramStatus = { isAsking: false };
  const newFrom = text.length - newLength;

  for (const { 0: report, 1: body, index } of text.matchAll(REPORTS)) {
    if (index + report.length <= newFrom) continue;
    if (body.trim() === '?') {
      status.isAsking = true;
      continue;
    }

    const pairs = new Map(
      body.split(':').map((pair) => {
        const [key, value = ''] = pair.split('=', 2);
        return [key.trim(), value.trim()];
      }),
    );
    // A report with an id is about one of the program's own workers.
    if (pairs.has('id')) continue;

    const state = pairs.get('state');
    if (state === 'clear') status.state = null;
    else if (isState(state)) status.state = state;
  }

  return status;
}

function isState(state: string | undefined): state is TProgramState {
  return (STATES as readonly (string | undefined)[]).includes(state);
}
