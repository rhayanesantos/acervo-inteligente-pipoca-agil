import dotenv from "dotenv";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("production"),
  DEBUG: z
    .string()
    .optional()
    .transform((val) => val?.trim().toLowerCase() === "true"),
  LOG: z
    .string()
    .optional()
    .transform((val) => val?.trim().toLowerCase() === "true"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),

  APP_NAME: z.string().default("Pipoca Agil API"),
  // PORT/HOST are only used by `npm run dev` / `npm start`; Vercel ignores them.
  PORT: z
    .string()
    .default("3000")
    .transform((val) => parseInt(val)),
  HOST: z.string().default("0.0.0.0"),
  BASE_URL: z.url(),
  MAX_REQUESTS_PER_MINUTE: z
    .string()
    .default("100")
    .transform((val) => parseInt(val)),
  // Comma-separated list of site URLs allowed to call the API (CORS).
  ALLOWED_ORIGINS: z
    .string()
    .default("")
    .transform((val) =>
      val
        .split(",")
        .map((origin) => origin.trim().replace(/\/+$/, ""))
        .filter(Boolean),
    ),

  DATABASE_URL: z.string(),

  AUTH_SECRET: z.string(),

  // Shared secret with the site (same value in both Vercel projects). The
  // admin reads (GET /api/analytics, GET /api/feedback-forms/:formId/responses)
  // only answer requests whose "x-admin-token" header equals it. When it is
  // not set, those reads are refused.
  ADMIN_ACCESS_TOKEN: z
    .string()
    .optional()
    .transform((val) => val?.trim() || undefined),
});

// Load .env for local development while keeping hosted environments (Vercel)
// fully based on process.env.
dotenv.config({ quiet: true });

// On Vercel, fall back to the production domain when BASE_URL is not set.
if (!process.env.BASE_URL && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  process.env.BASE_URL = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
}

const env = envSchema.parse(process.env);

export { env };
