import { z } from 'zod';

const env = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.string().url(),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:8081'),
    OTP_DEV_ECHO: z
      .string()
      .default('false')
      .transform((v) => v === 'true'),
  })
  .parse(process.env);

if (env.NODE_ENV === 'production' && env.OTP_DEV_ECHO) {
  throw new Error('OTP_DEV_ECHO must be false in production');
}

export const config = {
  ...env,
  corsOrigins: env.CORS_ORIGINS.split(',').map((s) => s.trim()),
  jwtTtl: '7d',
  otp: { ttlSec: 300, maxAttempts: 5 },
  /** A provider location older than this is treated as stale (not dispatchable). */
  locationFreshMin: 10,
};

export type Config = typeof config;

const LOCALHOST = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;

/** CORS check shared by Express and Socket.io: the allow-list, plus any localhost port in development. */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // native apps and curl send no Origin header
  if (config.corsOrigins.includes(origin)) return true;
  return config.NODE_ENV !== 'production' && LOCALHOST.test(origin);
}

export const corsOrigin = (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) =>
  cb(null, isAllowedOrigin(origin));
