import { z } from "zod";

export const pairPayloadSchema = z.strictObject({
  code: z.string().regex(/^\d{6}$/, "Pairing code must be 6 digits"),
});

export type TPairPayload = z.infer<typeof pairPayloadSchema>;

export type TPairResponse = {
  token: string;
  expiresAt: string;
};

export type TAuthSession = {
  id: string;
  createdAt: string;
  expiresAt: string;
};
