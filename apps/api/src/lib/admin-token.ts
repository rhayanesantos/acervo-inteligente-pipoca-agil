import { createHash, timingSafeEqual } from "node:crypto";

import { FastifyRequest } from "fastify";
import { Forbidden, Unauthorized } from "http-errors";

import { env } from "@/config";

export const ADMIN_TOKEN_HEADER = "x-admin-token";

// Hashing both sides gives buffers of the same length, so the comparison takes
// the same time whatever the token received (no length leak either).
const digest = (value: string) => createHash("sha256").update(value).digest();

export const isValidAdminToken = (
  received: string | null | undefined,
  expected: string | null | undefined = env.ADMIN_ACCESS_TOKEN,
): boolean => {
  if (!expected || !received) return false;
  return timingSafeEqual(digest(received), digest(expected));
};

/**
 * preHandler for admin-only reads. The site sends the shared
 * ADMIN_ACCESS_TOKEN (server to server) in the "x-admin-token" header.
 * - no header: 401 Unauthorized;
 * - wrong token, or ADMIN_ACCESS_TOKEN not configured on the API: 403 Forbidden.
 */
export const requireAdminToken = async (request: FastifyRequest) => {
  const header = request.headers[ADMIN_TOKEN_HEADER];
  const received = Array.isArray(header) ? header[0] : header;

  if (!received) throw new Unauthorized("ADMIN_TOKEN_REQUIRED");
  if (!isValidAdminToken(received)) throw new Forbidden("INVALID_ADMIN_TOKEN");
};
