import { z } from "zod";

export const pairPayloadSchema = z.strictObject({
  code: z.string().regex(/^\d{6}$/, "Pairing code must be 6 digits"),
});

export type TPairPayload = z.infer<typeof pairPayloadSchema>;

export const signInPayloadSchema = z.strictObject({
  secret: z.string().regex(/^[0-9a-f]{64}$/),
});

export type TSignInPayload = z.infer<typeof signInPayloadSchema>;

export type TPairResponse = {
  token: string;
  expiresAt: string;
};

export type TAuthSession = {
  id: string;
  createdAt: string;
  expiresAt: string;
};
