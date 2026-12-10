"use client";

import { setTrackingExcluded, TRACKING_EXCLUDED_KEY } from "@/lib/analytics";
import { useLocalStorageValue } from "@/lib/use-local-storage";

export function TrackingOptOut() {
  const preference = useLocalStorageValue(TRACKING_EXCLUDED_KEY);
  if (preference === undefined) return null;

  const excluded = preference === "1";
  const toggle = () => setTrackingExcluded(!excluded);

  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-amber-400/60 bg-[#0c1225] p-4 sm:p-6">
      <p aria-live="polite">
        {excluded
          ? "Pronto: este navegador não é contado nas estatísticas do site."
          : "Este navegador é contado, de forma anônima, nas estatísticas do site."}
      </p>
      <button
        type="button"
        onClick={toggle}
        className="cursor-pointer rounded-4xl border border-[#FBBF24] px-5 py-2 text-xs font-bold text-[#FBBF24] uppercase transition hover:bg-[#FBBF24] hover:text-[#0F172A] focus-visible:ring-2 focus-visible:ring-[#FBBF24] focus-visible:outline-none sm:text-sm"
      >
        {excluded ? "Voltar a ser contado" : "Não contar este navegador"}
      </button>
    </div>
  );
}
