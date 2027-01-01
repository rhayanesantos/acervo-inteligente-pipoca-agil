import { apiGet } from "@/lib/api-client";
import type { PaginatedTrails } from "@acervo/schemas";
import { TrilhasContent } from "./components/trilhas-card";

export default async function PageTrilhas() {
  const fetchedData = await apiGet<PaginatedTrails>("/api/trails", {
    cache: process.env.NODE_ENV === "production" ? "force-cache" : "no-cache",
    next: { revalidate: 24 * 60 * 60 }, // 24 hours
  });

  // Se a API falhar, a página não é gerada. Assim a falha não fica guardada no
  // cache: quem visita continua vendo a última versão boa, e a próxima visita
  // tenta de novo. Na publicação, a falha interrompe o build e a versão
  // anterior do site continua no ar.
  if (!fetchedData.success) {
    throw new Error(`Falha ao carregar as trilhas: ${fetchedData.message}`);
  }

  return <TrilhasContent trilhas={fetchedData.data?.items || []} />;
}
