export const SORT_OPTIONS = ['popular','rating','price_asc','price_desc','newest'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];