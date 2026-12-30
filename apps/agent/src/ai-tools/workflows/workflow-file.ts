import {
  aiWorkflowStepSchema,
  type TAiWorkflowCreate,
  type TAiWorkflowStep,
  type TAiWorkflowTool,
} from '@deveye/shared';
import { stringify } from 'yaml';
import {
  setFrontMatterValue,
  splitFrontMatter,
  textOrNull,
} from '../config-files/front-matter.js';

const STEPS_MARKER = 'Do the steps below in order.';
const CONTINUATION = '   ';
// A step's task goes on over indented lines, with or without blank lines between them.
const STEP =
  /^\d+\. \*\*([A-Za-z0-9][\w-]*)\*\*: (.*(?:\r?\n(?:[ \t]*\r?\n)* {3}.*)*)(\r?\n|$)/gm;
const CODEX_ONLY_ON_REQUEST = '. Use only when the user asks for it by name.';

const REQUEST_LINE: Record<TAiWorkflowTool, string> = {
  'claude-code': 'Run this workflow for: $ARGUMENTS',
  opencode: 'Run this workflow for: $ARGUMENTS',
  codex: "Run this workflow for the user's request.",
};

const HANDOFF: Record<TAiWorkflowTool, string> = {
  'claude-code': 'Hand each step to the named subagent with the Agent tool.',
  opencode: 'Hand each step to the named subagent with the subagent tool.',
  codex: 'For each step, spawn a subagent of the named agent type.',
};

export type TParsedWorkflow = {
  name: string | null;
  description: string;
  steps: TAiWorkflowStep[];
};

export function parseWorkflow(content: string): TParsedWorkflow | null {
  const { data, body } = splitFrontMatter(content);
  const steps = parseSteps(body);
  if (!steps) return null;

  return {
    name: textOrNull(data.name),
    description: (textOrNull(data.description) ?? '').replace(
      CODEX_ONLY_ON_REQUEST,
      '',
    ),
    steps,
  };
}

export function isWorkflowFile(content: string): boolean {
  return parseSteps(splitFrontMatter(content).body) !== null;
}

function parseSteps(body: string): TAiWorkflowStep[] | null {
  if (!body.includes(STEPS_MARKER)) return null;

  const steps = [...body.matchAll(STEP)].map(([, agent, task]) => ({
    agent,
    task: task.replace(/\r?\n(?: {3})?/g, '\n'),
  }));

  const parsed = aiWorkflowStepSchema.array().min(1).safeParse(steps);
  return parsed.success ? parsed.data : null;
}

function stepPrompt(step: TAiWorkflowStep, index: number): string {
  const task = step.task.split(/\r?\n/).join(`\n${CONTINUATION}`);
  return `${index + 1}. **${step.agent}**: ${task}`;
}

function frontMatterFor(
  workflow: TAiWorkflowCreate,
): Record<string, unknown> & { description: string } {
  switch (workflow.tool) {
    case 'claude-code':
      return {
        name: workflow.name,
        description: workflow.description,
        'argument-hint': '<what to work on>',
        'disable-model-invocation': true,
      };
    case 'codex':
      return {
        name: workflow.name,
        description:
          workflow.description.replace(/\.$/, '') + CODEX_ONLY_ON_REQUEST,
      };
    case 'opencode':
      return { description: workflow.description };
  }
}

// Keeps whatever was added to the file by hand around and between the steps.
export function updateWorkflowContent(
  content: string,
  workflow: TAiWorkflowCreate,
): string {
  const { body } = splitFrontMatter(content);
  const slots = fillSlots(parseSteps(body) ?? [], workflow.steps);
  let index = 0;

  const updatedBody = body.replace(
    STEP,
    (_match, _agent, _task, lineEnd: string) => {
      const prompts = slots[index++];
      return prompts.length ? prompts.join('\n') + lineEnd : '';
    },
  );
  const updated = setFrontMatterValue(
    content.slice(0, content.length - body.length) + updatedBody,
    'description',
    frontMatterFor(workflow).description,
  );

  return content.includes('\r\n') ? updated.replace(/\r?\n/g, '\r\n') : updated;
}

// Unchanged steps at the end stay where they are, so a note above one of them still applies to it.
function fillSlots(
  stored: TAiWorkflowStep[],
  steps: TAiWorkflowStep[],
): string[][] {
  const prompts = steps.map(stepPrompt);
  const added = steps.length - stored.length;
  let unchangedFrom = stored.length;

  while (
    unchangedFrom > 0 &&
    isSameStep(stored[unchangedFrom - 1], steps[unchangedFrom - 1 + added])
  ) {
    unchangedFrom -= 1;
  }

  const changed = prompts.slice(0, unchangedFrom + added);

  return stored.map((_, slot) => {
    if (slot >= unchangedFrom) {
      return prompts.slice(slot === 0 ? 0 : slot + added, slot + added + 1);
    }
    return changed.slice(
      slot,
      slot === unchangedFrom - 1 ? undefined : slot + 1,
    );
  });
}

function isSameStep(
  stored: TAiWorkflowStep,
  step: TAiWorkflowStep | undefined,
): boolean {
  return stored.agent === step?.agent && stored.task === step.task;
}

export function writeWorkflowContent(workflow: TAiWorkflowCreate): string {
  return `---
${stringify(frontMatterFor(workflow))}---

${REQUEST_LINE[workflow.tool]}

${STEPS_MARKER} ${HANDOFF[workflow.tool]} Give it the task, the request above, and what the earlier steps produced, since a subagent doesn't see this conversation. Wait for each step to finish before starting the next. If a step fails or finds problems it can't fix, stop and tell me what happened instead of going on.

${workflow.steps.map(stepPrompt).join('\n')}

When every step is done, give a short summary of what each step did.
`;
}
