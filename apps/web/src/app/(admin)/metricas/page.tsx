import { apiGet } from "@/lib/api-client";
import {
  AnalyticsEvent,
  AnalyticsEventsPage,
  FeedbackForm,
  FeedbackResponse,
  ListVideosQuery,
  PaginatedVideos,
} from "@acervo/schemas";
import type { Result } from "@acervo/schemas";
import { compactEvents } from "@/lib/compact-events";
import { MetricasDetails } from "./components/metricas-details";
import { AdminTools } from "./components/admin-tools";

// Events and feedback answers are private: the API only returns them with the
// shared ADMIN_ACCESS_TOKEN in the "x-admin-token" header. This page is a
// server component, so the token stays on the server (never sent to the
// browser). Without it the API answers 401 and the page shows an error.
const adminHeaders = (): Record<string, string> => {
  const token = process.env.ADMIN_ACCESS_TOKEN;
  return token ? { "x-admin-token": token } : {};
};

// The API gives the events in pages (so no response gets too big); read them
// all. MAX_PAGES only guards against an endless loop.
const ANALYTICS_PAGE_SIZE = 5000;
const MAX_PAGES = 200;

const fetchAnalyticsData = async (): Promise<Result<AnalyticsEvent[]>> => {
  const events: AnalyticsEvent[] = [];
  let cursor: string | null = null;

  for (let page = 0; page < MAX_PAGES; page++) {
    const query = new URLSearchParams({ limit: String(ANALYTICS_PAGE_SIZE) });
    if (cursor) query.set("cursor", cursor);

    const result = await apiGet<AnalyticsEventsPage>(`/api/analytics?${query}`, {
      cache: "no-store",
      headers: adminHeaders(),
    });
    if (!result.success || !result.data) {
      return { success: false, code: result.code, message: result.message };
    }

    // An API older than the pagination (e.g. while a preview of the site
    // still talks to the published API) sends every event in one array.
    const data = result.data as AnalyticsEventsPage | AnalyticsEvent[];
    if (Array.isArray(data)) return { success: true, data, code: 200 };

    events.push(...result.data.items);
    cursor = result.data.nextCursor;
    if (!cursor) break;
  }

  return { success: true, data: events, code: 200 };
};

const fetchVideosData = () => {
  const params = { page: 1, pageSize: 100 } as ListVideosQuery;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const queryString = new URLSearchParams(params as any).toString();
  return apiGet<PaginatedVideos>(`/api/videos?${queryString}`, { cache: "no-store" });
};

const fetchFeedbackFormData = () =>
  apiGet<FeedbackForm>("/api/feedback-forms/feedback-form-global-trail", { cache: "no-store" });

const fetchFeedbackResponsesData = () =>
  apiGet<FeedbackResponse[]>("/api/feedback-forms/feedback-form-global-trail/responses", {
    cache: "no-store",
    headers: adminHeaders(),
  });

type MetricasPageProps = { searchParams: Promise<{ hash?: string | string[] }> };

export default async function MetricasPage({ searchParams }: MetricasPageProps) {
  // Already checked by src/proxy.ts; the admin tools pass it back to the
  // server actions, which check it again.
  const { hash } = await searchParams;
  const adminHash = Array.isArray(hash) ? (hash[0] ?? "") : (hash ?? "");

  const [analyticsData, videosData, feedbackFormData, feedbackResponsesData] = await Promise.all([
    fetchAnalyticsData(),
    fetchVideosData(),
    fetchFeedbackFormData(),
    fetchFeedbackResponsesData(),
  ]);

  if (!analyticsData.success || !analyticsData.data) {
    console.error("Analytics data fetch failed:", analyticsData);
  }
  if (!videosData.success || !videosData.data) {
    console.error("Videos data fetch failed:", videosData);
  }
  if (!feedbackFormData.success || !feedbackFormData.data) {
    console.error("FeedbackForm data fetch failed:", feedbackFormData);
  }
  if (!feedbackResponsesData.success || !feedbackResponsesData.data) {
    console.error("FeedbackResponses data fetch failed:", feedbackResponsesData);
  }

  if (!analyticsData.success || !analyticsData.data) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Métricas</h1>
          <p className="text-muted-foreground mt-2">Análise de eventos de analytics</p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-red-800">Erro ao carregar dados de analytics</p>
        </div>
      </div>
    );
  }

  if (!videosData.success || !videosData.data) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Métricas</h1>
          <p className="text-muted-foreground mt-2">Análise de eventos de analytics</p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-red-800">Erro ao carregar dados de vídeos</p>
        </div>
      </div>
    );
  }

  if (!feedbackFormData.success || !feedbackFormData.data) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Métricas</h1>
          <p className="text-muted-foreground mt-2">Análise de eventos de analytics</p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-red-800">Erro ao carregar dados de FeedbackForm</p>
        </div>
      </div>
    );
  }

  if (!feedbackResponsesData.success || !feedbackResponsesData.data) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Métricas</h1>
          <p className="text-muted-foreground mt-2">Análise de eventos de analytics</p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-red-800">Erro ao carregar dados de FeedbackResponses</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 p-2 md:p-4">
      {/* Header */}
      <div className="flex flex-col gap-2">
        <h1 className="text-center text-3xl font-bold">Métricas</h1>
        <p className="text-muted-foreground text-center">
          Visualize padrões de engajamento dos usuários, análise de cliques e acesso às páginas.
        </p>
      </div>

      <AdminTools hash={adminHash} />

      <MetricasDetails
        compactedEvents={compactEvents(analyticsData.data)}
        videos={videosData.data.items}
        feedbackForm={feedbackFormData.data}
        feedbackResponses={feedbackResponsesData.data}
      />
    </div>
  );
}
