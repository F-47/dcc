import { z } from "zod";

export const paginationQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
    search: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .optional(),
  })
  .strict();

export type TPaginationQuery = z.input<typeof paginationQuerySchema>;
export type TParsedPaginationQuery = z.output<typeof paginationQuerySchema>;

export type TPaginationMeta = {
  limit: number;
  offset: number;
  hasMore: boolean;
  total?: number;
};

export type TPaginatedResponse<T> = {
  items: T[];
  pagination: TPaginationMeta;
};
