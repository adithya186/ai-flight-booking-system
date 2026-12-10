import { z } from 'zod';

export const adminBookingsQuerySchema = z.object({
  status: z.enum(['CONFIRMED', 'CANCELLED']).optional(),
  search: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminPaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const carrierCodeParamsSchema = z.object({
  carrierCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,3}$/, 'Carrier code must be 2-3 alphanumeric characters'),
});

export const upsertAirlineSchema = z.object({
  airlineName: z.string().trim().min(2).max(80),
  onTimePerformance: z.number().min(0).max(100),
  cancellationRate: z.number().min(0).max(100),
  customerRating: z.number().min(1).max(5),
});
