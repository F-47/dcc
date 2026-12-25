import { z } from "zod";
import { textField } from "./fields.js";

// Both reach the ssh command line, where a leading dash would be read as an option.
const HOST_PATTERN = /^[A-Za-z0-9_:][A-Za-z0-9._:%-]*$/;
const USERNAME_PATTERN = /^[A-Za-z0-9_.][A-Za-z0-9_.@+\\-]*$/;

export const sshServerPayloadSchema = z.strictObject({
  name: textField("Name", 60, 1),
  host: z.string().trim().min(1, "Host is required").max(255).regex(HOST_PATTERN, "Enter a host name or IP address"),
  port: z.int("Enter a port number").min(1, "Port must be 1 to 65535").max(65535, "Port must be 1 to 65535").nullable(),
  username: z
    .string()
    .trim()
    .min(1, "Username is required")
    .max(100)
    .regex(USERNAME_PATTERN, "This username has characters SSH can't use"),
  keyPath: z.string().trim().min(1).max(500).nullable(),
});

export type TSshServerPayload = z.infer<typeof sshServerPayloadSchema>;

export type TSshConfigHost = { host: string; username: string };

export type TSshServer = TSshServerPayload & { id: number };

export const SSH_PROMPTS_EVENT = "ssh:prompts";

export type TSshPrompt = {
  id: string;
  serverName: string;
  text: string;
  kind: "secret" | "confirm";
  isRetry: boolean;
};

export const sshPromptAnswerSchema = z.strictObject({
  answer: z
    .string()
    .min(1, "Enter an answer")
    .max(1000)
    .regex(/^[^\r\n]*$/, "Use one line"),
});

export type TSshPromptAnswer = z.infer<typeof sshPromptAnswerSchema>;
