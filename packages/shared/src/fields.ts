import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_UTF8_BYTES = 72;

export const passwordTooShortMessage = "Password must be at least 8 characters long";
export const passwordTooLongMessage = "Password is too long. Please try a shorter password.";

export function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export const passwordField = z
  .string()
  .min(PASSWORD_MIN_LENGTH, passwordTooShortMessage)
  .refine((value) => utf8ByteLength(value) <= PASSWORD_MAX_UTF8_BYTES, passwordTooLongMessage);

export function textField(label: string, max: number, min = 2) {
  return z
    .string()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters long`)
    .max(max, `${label} cannot exceed ${max} characters`);
}
