import { z } from "zod";

export const desktopAlertSchema = z.strictObject({
  title: z.string().min(1).max(200),
  body: z.string().max(2000),
  sessionId: z.uuid(),
});

export type TDesktopAlert = z.infer<typeof desktopAlertSchema>;
