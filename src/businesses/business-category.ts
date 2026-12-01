export const BUSINESS_CATEGORIES = [
  'home',
  'professional',
  'creative',
  'health',
  'education',
  'events',
  'other',
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];