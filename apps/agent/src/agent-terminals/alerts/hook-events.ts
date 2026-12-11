import type { TTerminalAlert } from '@dcc/shared';
import { z } from 'zod';

const WAITING_NOTIFICATIONS = new Set([
  'permission_prompt',
  'elicitation_dialog',
  'agent_needs_input',
]);

export const hookEventSchema = z.strictObject({
  hook_event_name: z.string().max(100),
  notification_type: z.string().max(100).optional(),
  tool_name: z.string().max(100).optional(),
  is_interrupt: z.boolean().optional(),
  tool: z.string().max(100).optional(),
  cwd: z.string().max(4096).optional(),
  message: z.string().max(500).optional(),
});

export type THookEvent = z.infer<typeof hookEventSchema>;

export function toAlert(
  sessionId: string,
  hook: THookEvent,
): TTerminalAlert | null {
  if (hook.hook_event_name === 'Stop') {
    return hook.is_interrupt
      ? null
      : { sessionId, kind: 'done', message: null };
  }

  if (hook.hook_event_name === 'StopFailure') {
    return { sessionId, kind: 'failed', message: hook.message ?? null };
  }

  if (
    hook.hook_event_name === 'PreToolUse' &&
    hook.tool_name === 'AskUserQuestion'
  ) {
    return {
      sessionId,
      kind: 'waiting',
      message: 'Claude has a question for you',
    };
  }

  if (hook.hook_event_name === 'PermissionRequest') {
    return { sessionId, kind: 'waiting', message: hook.message ?? null };
  }

  if (
    hook.hook_event_name === 'Notification' &&
    WAITING_NOTIFICATIONS.has(hook.notification_type ?? '')
  ) {
    return { sessionId, kind: 'waiting', message: hook.message ?? null };
  }

  return null;
}
