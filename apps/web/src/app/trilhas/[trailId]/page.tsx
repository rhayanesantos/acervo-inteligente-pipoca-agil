import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api-client";
import type { Trail, FeedbackForm, PaginatedTrails } from "@acervo/schemas";
import { TrilhaDetail } from "./components/trilha-detail";

// Pages are generated ahead of time and refreshed at most once per hour.
export const revalidate = 3600;

const cacheOptions = { cache: "force-cache", next: { revalidate: 3600 } } as const;

export async function generateStaticParams(): Promise<{ trailId: string }[]> {
  try {
    const trails = await apiGet<PaginatedTrails>("/api/trails", cacheOptions);
    if (!trails.success || !trails.data) return [];
    return trails.data.items.map((trail) => ({ trailId: trail.id }));
  } catch {
    // API unavailable during the build: pages are rendered on first visit instead.
    return [];
  }
}

const fetchedTrailData = async (trailId: string) =>
  await apiGet<Trail>(`/api/trails/${trailId}`, cacheOptions);

const fetchedFeedbackFormData = async () =>
  await apiGet<FeedbackForm>("/api/feedback-forms/feedback-form-global-trail", cacheOptions);

export default async function TrilhaPage({ params }: { params: Promise<{ trailId: string }> }) {
  const { trailId } = await params;

  const [trailData, feedbackFormData] = await Promise.all([
    fetchedTrailData(trailId),
    fetchedFeedbackFormData(),
  ]);

  if (!trailData.success || !trailData.data) {
    if (trailData.code === 404) notFound();
    // Falha da API: a página não é gerada, para a falha não ficar guardada no
    // cache. Continua valendo a última versão boa, e a próxima visita tenta de novo.
    throw new Error(`Falha ao carregar a trilha ${trailId}: ${trailData.message}`);
  }

  return <TrilhaDetail trail={trailData.data} feedbackForm={feedbackFormData.data} />;
}
