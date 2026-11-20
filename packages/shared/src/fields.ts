import { z } from "zod";

export function textField(label: string, max: number, min = 2) {
  return z
    .string()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters long`)
    .max(max, `${label} cannot exceed ${max} characters`);
}
