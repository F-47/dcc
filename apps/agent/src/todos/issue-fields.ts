import type { ProjectTodo } from '../../generated/prisma/client.js';
import type { TRemoteIssue } from './issue-clis.js';

const TITLE_MAX = 200;
const DESCRIPTION_MAX = 1000;
const HALF_EMOJI_END = /[\uD800-\uDBFF]$/;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;

export type TTodoFields = Pick<
  ProjectTodo,
  'title' | 'description' | 'dueDate' | 'isCompleted'
>;

type TIssueTodoFields = Omit<TTodoFields, 'dueDate'> &
  Partial<Pick<TTodoFields, 'dueDate'>>;

export function toTodoFields(issue: TRemoteIssue): TIssueTodoFields {
  const description = issue.description.replace(HTML_COMMENT, '').trim();

  return {
    title: shorten(issue.title, TITLE_MAX),
    description: description ? shorten(description, DESCRIPTION_MAX) : null,
    isCompleted: issue.isClosed,
    ...(issue.dueDate !== undefined && {
      dueDate: issue.dueDate
        ? new Date(`${issue.dueDate}T23:59:59.000Z`)
        : null,
    }),
  };
}

function shorten(text: string, max: number) {
  return text.length > max
    ? `${text.slice(0, max - 1).replace(HALF_EMOJI_END, '')}…`
    : text;
}
