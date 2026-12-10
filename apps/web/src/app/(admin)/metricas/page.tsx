import { apiGet } from "@/lib/api-client";
import type {
  AnalyticsEvent,
  AnalyticsEventsPage,
  FeedbackForm,
  FeedbackResponse,
  PaginatedTrails,
} from "@acervo/schemas";
import type { Result } from "@acervo/schemas";
import { compactEvents } from "@/lib/compact-events";
import { type LoadProblems, MetricasDashboard } from "./components/metricas-dashboard";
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

// Trilhas com os vídeos: dão os nomes que aparecem na página.
const fetchTrailsData = () =>
  apiGet<PaginatedTrails>("/api/trails?page=1&pageSize=100", { cache: "no-store" });

const fetchFeedbackFormData = () =>
  apiGet<FeedbackForm>("/api/feedback-forms/feedback-form-global-trail", { cache: "no-store" });

const fetchFeedbackResponsesData = () =>
  apiGet<FeedbackResponse[]>("/api/feedback-forms/feedback-form-global-trail/responses", {
    cache: "no-store",
    headers: adminHeaders(),
  });

// Mensagens em português simples quando algo não carrega (o detalhe técnico
// vai para o log do servidor).
const isAccessProblem = (code: number | undefined) => code === 401 || code === 403;
const ACCESS_PROBLEM =
  "O site não conseguiu se identificar para a API. Confira se ADMIN_ACCESS_TOKEN tem o mesmo valor no site e na API (veja o DEPLOY.md).";

// "Hoje" e os outros períodos contam a partir da hora em que a página foi
// montada no servidor, para o navegador mostrar exatamente os mesmos números.
const pageTime = () => Date.now();

type MetricasPageProps = { searchParams: Promise<{ hash?: string | string[] }> };

export default async function MetricasPage({ searchParams }: MetricasPageProps) {
  // Already checked by src/proxy.ts; the admin tools pass it back to the
  // server actions, which check it again.
  const { hash } = await searchParams;
  const adminHash = Array.isArray(hash) ? (hash[0] ?? "") : (hash ?? "");

  const [analyticsData, trailsData, feedbackFormData, feedbackResponsesData] = await Promise.all([
    fetchAnalyticsData(),
    fetchTrailsData(),
    fetchFeedbackFormData(),
    fetchFeedbackResponsesData(),
  ]);

  const now = pageTime();
  const problems: LoadProblems = {};
  if (!analyticsData.success || !analyticsData.data) {
    console.error("Analytics data fetch failed:", analyticsData);
    problems.events = isAccessProblem(analyticsData.code)
      ? ACCESS_PROBLEM
      : "Não foi possível carregar as visitas agora. Recarregue a página daqui a alguns minutos.";
  }
  if (!trailsData.success || !trailsData.data) {
    console.error("Trails data fetch failed:", trailsData);
    problems.trails =
      "Não foi possível carregar os nomes das trilhas e dos vídeos agora; alguns aparecem como códigos.";
  }
  if (!feedbackResponsesData.success || !feedbackResponsesData.data) {
    console.error("FeedbackResponses data fetch failed:", feedbackResponsesData);
    problems.feedback = isAccessProblem(feedbackResponsesData.code)
      ? ACCESS_PROBLEM
      : "Não foi possível carregar as avaliações agora. Recarregue a página daqui a alguns minutos.";
  }
  if (!feedbackFormData.success || !feedbackFormData.data) {
    // Sem o formulário, as notas ainda aparecem; só faltam os textos das perguntas.
    console.error("FeedbackForm data fetch failed:", feedbackFormData);
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-6 md:py-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">Métricas</h1>
        <p className="text-muted-foreground">Como as pessoas estão usando a Pipoca Ágil.</p>
      </header>

      <MetricasDashboard
        compactedEvents={
          analyticsData.success && analyticsData.data ? compactEvents(analyticsData.data) : null
        }
        trails={trailsData.success ? (trailsData.data?.items ?? []) : []}
        feedbackForm={feedbackFormData.success ? (feedbackFormData.data ?? null) : null}
        feedbackResponses={
          feedbackResponsesData.success ? (feedbackResponsesData.data ?? null) : null
        }
        now={now}
        problems={problems}
      />

      <details className="group bg-card ring-foreground/10 rounded-xl ring-1">
        <summary className="cursor-pointer list-none px-5 py-4 font-semibold md:px-6 [&::-webkit-details-marker]:hidden">
          <span className="text-muted-foreground mr-2 inline-block transition-transform group-open:rotate-90">
            ›
          </span>
          Ajustes
          <span className="text-muted-foreground ml-2 text-sm font-normal">
            (apagar eventos antigos, não contar suas visitas)
          </span>
        </summary>
        <div className="px-5 pb-5 md:px-6">
          <AdminTools hash={adminHash} />
        </div>
      </details>
    </main>
  );
}
