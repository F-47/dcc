import type {
  TPaginatedResponse,
  TParsedPaginationQuery,
} from '@deveye/shared';

export function createPaginatedResponse<T>(
  items: T[],
  query: TParsedPaginationQuery,
): TPaginatedResponse<T> {
  const hasMore = items.length > query.limit;

  return {
    items: items.slice(0, query.limit),
    pagination: {
      limit: query.limit,
      offset: query.offset,
      hasMore,
    },
  };
}
