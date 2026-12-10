"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useLocalStorageValue, writeLocalStorage } from "@/lib/use-local-storage";

const NOTICE_SEEN_KEY = "pipoca-agil:aviso-privacidade";

/** Small notice, shown until dismissed, saying what the site records. */
export function PrivacyNotice() {
  const pathname = usePathname();
  const seen = useLocalStorageValue(NOTICE_SEEN_KEY);

  // undefined: still rendering on the server, show nothing yet.
  if (seen === undefined || seen === "1") return null;
  if (pathname?.startsWith("/metricas") || pathname === "/privacidade") return null;

  const dismiss = () => writeLocalStorage(NOTICE_SEEN_KEY, "1");

  return (
    <div
      role="region"
      aria-label="Aviso de privacidade"
      className="fixed inset-x-0 bottom-0 z-40 p-3 sm:p-4"
    >
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 rounded-2xl border border-amber-400/60 bg-[#0c1225] px-4 py-3 text-center text-xs text-[#F1F5F9] shadow-[0_15px_40px_0_rgba(0,0,0,0.45)] sm:flex-row sm:text-left sm:text-sm">
        <p className="flex-1">
          Registramos de forma anônima como o site é usado (páginas, cliques e vídeos) para melhorar
          o projeto.{" "}
          <Link href="/privacidade" className="font-bold text-[#FBBF24] underline">
            Saiba mais
          </Link>
        </p>
        <button
          type="button"
          onClick={dismiss}
          className="shrink-0 cursor-pointer rounded-4xl border border-[#FBBF24] px-5 py-1.5 font-bold text-[#FBBF24] uppercase transition hover:bg-[#FBBF24] hover:text-[#0F172A] focus-visible:ring-2 focus-visible:ring-[#FBBF24] focus-visible:outline-none"
        >
          Entendi
        </button>
      </div>
    </div>
  );
}
