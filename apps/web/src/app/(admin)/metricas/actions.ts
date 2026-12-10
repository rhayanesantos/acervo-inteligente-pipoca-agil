"use server";

import type { AnalyticsCount } from "@acervo/schemas";
import { isValidAdminToken } from "@/lib/admin-auth";
import { apiDelete, apiGet } from "@/lib/api-client";

// Server actions can be called by anyone who finds them, so each one checks
// the admin token from the page URL before doing anything. The token sent to
// the API comes from the server's own environment.

export type EventsCountResult = { ok: true; count: number } | { ok: false; message: string };

const check = (hash: string, before: string): string | null => {
  if (!isValidAdminToken(hash)) return "Acesso negado.";
  if (Number.isNaN(new Date(before).getTime())) return "Data inválida.";
  return null;
};

const adminHeaders = () => ({ "x-admin-token": process.env.ADMIN_ACCESS_TOKEN ?? "" });

export async function countEventsBefore(hash: string, before: string): Promise<EventsCountResult> {
  const error = check(hash, before);
  if (error) return { ok: false, message: error };

  const query = new URLSearchParams({ before: new Date(before).toISOString() });
  const result = await apiGet<AnalyticsCount>(`/api/analytics/count?${query}`, {
    cache: "no-store",
    headers: adminHeaders(),
  });
  if (!result.success || !result.data) {
    return { ok: false, message: "Não foi possível contar os eventos. Tente de novo." };
  }
  return { ok: true, count: result.data.count };
}

export async function deleteEventsBefore(hash: string, before: string): Promise<EventsCountResult> {
  const error = check(hash, before);
  if (error) return { ok: false, message: error };

  const query = new URLSearchParams({ before: new Date(before).toISOString() });
  const result = await apiDelete<AnalyticsCount>(`/api/analytics?${query}`, {
    cache: "no-store",
    headers: adminHeaders(),
  });
  if (!result.success || !result.data) {
    return { ok: false, message: "Não foi possível apagar os eventos. Tente de novo." };
  }
  return { ok: true, count: result.data.count };
}
