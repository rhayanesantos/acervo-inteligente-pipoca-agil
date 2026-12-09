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
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#1E1E1E] font-sans">
        <p className="text-base text-[#F1F5F9]">Não foi possível carregar a trilha.</p>
      </main>
    );
  }

  return <TrilhaDetail trail={trailData.data} feedbackForm={feedbackFormData.data} />;
}
