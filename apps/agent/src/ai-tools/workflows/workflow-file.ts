import {
  aiWorkflowStepSchema,
  type TAiWorkflowCreate,
  type TAiWorkflowStep,
  type TAiWorkflowTool,
} from '@dcc/shared';
import { stringify } from 'yaml';
import { splitFrontMatter, textOrNull } from '../front-matter.js';

const STEPS_MARKER = 'Do the steps below in order.';
const STEP_LINE = /^\d+\. \*\*([A-Za-z0-9][\w-]*)\*\*: (.*)$/;
const CONTINUATION = '   ';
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

  const steps: TAiWorkflowStep[] = [];
  for (const line of body.split(/\r?\n/)) {
    const match = STEP_LINE.exec(line);
    if (match) {
      steps.push({ agent: match[1], task: match[2] });
    } else if (line.startsWith(CONTINUATION) && steps.length > 0) {
      steps[steps.length - 1].task += `\n${line.slice(CONTINUATION.length)}`;
    }
  }

  const parsed = aiWorkflowStepSchema.array().min(1).safeParse(steps);
  return parsed.success ? parsed.data : null;
}

function stepsPrompt(steps: TAiWorkflowStep[]): string {
  return steps
    .map((step, index) => {
      const task = step.task.split(/\r?\n/).join(`\n${CONTINUATION}`);
      return `${index + 1}. **${step.agent}**: ${task}`;
    })
    .join('\n');
}

function frontMatterFor(workflow: TAiWorkflowCreate): Record<string, unknown> {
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

export function writeWorkflowContent(workflow: TAiWorkflowCreate): string {
  return `---
${stringify(frontMatterFor(workflow))}---

${REQUEST_LINE[workflow.tool]}

${STEPS_MARKER} ${HANDOFF[workflow.tool]} Give it the task, the request above, and what the earlier steps produced, since a subagent doesn't see this conversation. Wait for each step to finish before starting the next. If a step fails or finds problems it can't fix, stop and tell me what happened instead of going on.

${stepsPrompt(workflow.steps)}

When every step is done, give a short summary of what each step did.
`;
}
