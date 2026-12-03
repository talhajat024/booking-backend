export const PRICE_UNITS = ['hour', 'project', 'session', 'visit'] as const;

export type PriceUnit = (typeof PRICE_UNITS)[number];