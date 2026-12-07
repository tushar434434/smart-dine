import { z } from 'zod';

export const registerSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email().toLowerCase(),
  password: z.string().min(8).max(72),
  restaurantName: z.string().min(2).max(120),
  restaurantSlug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
});

export const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
});
