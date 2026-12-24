export const SERVICE_STATUSES = ['active', 'draft', 'inactive'] as const;

export type ServiceStatus = (typeof SERVICE_STATUSES)[number];