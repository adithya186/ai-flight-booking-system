import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const seatMapQuerySchema = z.object({
  flightKey: z.string().trim().min(5, 'flightKey is required').max(120),
  cabinClass: z
    .enum(['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST'])
    .default('ECONOMY'),
});

const passengerInputSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  email: z.string().trim().toLowerCase().email('Valid passenger email is required'),
  phone: z
    .string()
    .trim()
    .min(6, 'Phone number must be at least 6 characters')
    .max(25),
  dateOfBirth: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateOfBirth must be YYYY-MM-DD'),
  passportNumber: z.string().trim().max(30).optional().default(''),
  seatNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^\d{1,2}[A-Z]$/, 'Invalid seat number format (e.g. 12A)'),
});

export const createBookingSchema = z.object({
  flight: z.object({
    id: z.string().min(1),
    airlineCode: z.string().trim().toUpperCase().min(2).max(3),
    airlineName: z.string().trim().min(1),
    flightNumber: z.string().trim().min(2),
    origin: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
    destination: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
    departureTime: z.string().min(10),
    arrivalTime: z.string().min(10),
    totalDurationMinutes: z.number().positive(),
    stops: z.number().int().min(0),
    layovers: z.array(z.any()).optional().default([]),
    segments: z.array(z.any()).optional().default([]),
    price: z.object({
      total: z.number().positive(),
      base: z.number().nonnegative().optional(),
      currency: z.string().trim().toUpperCase().default('USD'),
    }),
    baggage: z.record(z.any()).optional().default({}),
    fareRules: z.record(z.any()).optional().default({}),
    cabinClass: z
      .enum(['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST'])
      .optional()
      .default('ECONOMY'),
    dataSource: z.enum(['amadeus', 'mock']),
    isMock: z.boolean().default(false),
  }),
  passengers: z
    .array(passengerInputSchema)
    .min(1, 'At least one passenger is required')
    .max(9, 'Maximum 9 passengers per booking'),
  aiRecommendationMeta: z
    .object({
      wasAiRecommended: z.boolean().default(false),
      rank: z.number().int().min(1).max(2).nullable().optional(),
      overallScore: z.number().min(0).max(100).nullable().optional(),
    })
    .optional(),
});

export const listBookingsQuerySchema = z.object({
  status: z.enum(['CONFIRMED', 'CANCELLED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const bookingIdParamsSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid booking ID'),
});

export const cancelBookingBodySchema = z.object({
  reason: z.string().trim().max(300).optional().default(''),
});
