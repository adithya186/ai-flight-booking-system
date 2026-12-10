import { z } from 'zod';

const iataCodeSchema = z
  .string({ required_error: 'Airport IATA code is required' })
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, 'Must be a valid 3-letter IATA airport code');

export const searchFlightsQuerySchema = z
  .object({
    origin: iataCodeSchema,
    destination: iataCodeSchema,
    departureDate: z
      .string({ required_error: 'departureDate is required' })
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'departureDate must be in YYYY-MM-DD format')
      .refine((val) => {
        const parsed = new Date(`${val}T00:00:00.000Z`);
        return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(val);
      }, 'departureDate is not a valid calendar date')
      .refine((val) => {
        const todayUtc = new Date().toISOString().slice(0, 10);
        return val >= todayUtc;
      }, 'departureDate cannot be in the past'),
    adults: z.coerce.number().int().min(1).max(9).default(1),
    cabinClass: z
      .enum(['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST'])
      .optional(),
    nonStop: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .optional()
      .transform((v) => (typeof v === 'boolean' ? v : v === undefined ? undefined : v === 'true')),
    max: z.coerce.number().int().min(1).max(50).default(20),
    currencyCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/)
      .default('USD'),
  })
  .refine((data) => data.origin !== data.destination, {
    message: 'Origin and destination airports must be different',
    path: ['destination'],
  });

export const airportSearchQuerySchema = z.object({
  q: z.string().trim().max(60).default(''),
});
