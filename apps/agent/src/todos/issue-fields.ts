import type { ProjectTodo } from '../../generated/prisma/client.js';
import type { TIssueFields, TRemoteIssue } from './issue-clis.js';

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

export function toIssueFields(todo: Partial<TTodoFields>) {
  return {
    ...(todo.title !== undefined && { title: todo.title }),
    ...(todo.description !== undefined && {
      description: todo.description ?? '',
    }),
    ...(todo.dueDate !== undefined && { dueDate: toDay(todo.dueDate) }),
    ...(todo.isCompleted !== undefined && { isClosed: todo.isCompleted }),
  } satisfies Partial<TIssueFields>;
}

export function pickChanges(
  current: Partial<TTodoFields>,
  next: Partial<TTodoFields>,
): Partial<TTodoFields> {
  const fields = (Object.keys(next) as Array<keyof TTodoFields>).filter(
    (field) =>
      next[field] !== undefined &&
      toComparable(next[field]) !== toComparable(current[field]),
  );

  return Object.fromEntries(fields.map((field) => [field, next[field]]));
}

export function omitFields(
  fields: Partial<TTodoFields>,
  omitted: Array<keyof TTodoFields>,
): Partial<TTodoFields> {
  return Object.fromEntries(
    Object.entries(fields).filter(
      ([field]) => !omitted.includes(field as keyof TTodoFields),
    ),
  );
}

// Sending back a shortened copy would cut the real issue's text.
export function findShortenedText(issue: TRemoteIssue) {
  const copy = toTodoFields(issue);

  return (['title', 'description'] as const).filter(
    (field) => (copy[field] ?? '') !== issue[field].trim(),
  );
}

function toDay(date: Date | null) {
  return date?.toISOString().slice(0, 10) ?? null;
}

function toComparable(value: TTodoFields[keyof TTodoFields] | undefined) {
  return value instanceof Date ? toDay(value) : (value ?? '');
}

function shorten(text: string, max: number) {
  return text.length > max
    ? `${text.slice(0, max - 1).replace(HALF_EMOJI_END, '')}…`
    : text;
}
