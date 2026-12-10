import { z } from 'zod';
import { searchFlightsQuerySchema } from './flightValidators.js';

const preferencesOverrideSchema = z
  .object({
    cabinClass: z.enum(['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST']).optional(),
    preferDirect: z.boolean().optional(),
    maxStops: z.number().int().min(0).max(3).optional(),
    preferredTimeOfDay: z.enum(['ANY', 'MORNING', 'AFTERNOON', 'EVENING', 'RED_EYE']).optional(),
    priceSensitivity: z.number().int().min(1).max(5).optional(),
    comfortPriority: z.number().int().min(1).max(5).optional(),
    baggagePriority: z.number().int().min(1).max(5).optional(),
    flexibilityPriority: z.number().int().min(1).max(5).optional(),
  })
  .optional();

export const recommendBodySchema = searchFlightsQuerySchema.and(
  z.object({
    prompt: z.string().trim().max(400).optional().default(''),
    preferences: preferencesOverrideSchema,
  })
);
