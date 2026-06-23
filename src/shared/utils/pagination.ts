export interface ParsedListQuery {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: 1 | -1;
}

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;

export function parseListQuery(query: {
  page?: string;
  limit?: string;
  sortBy?: string;
  sortOrder?: string;
}): ParsedListQuery {
  const page = Math.max(Number(query.page ?? DEFAULT_PAGE) || DEFAULT_PAGE, 1);
  const limit = Math.min(
    Math.max(Number(query.limit ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1),
    100,
  );
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    sortBy: query.sortBy ?? 'createdAt',
    sortOrder,
  };
}
