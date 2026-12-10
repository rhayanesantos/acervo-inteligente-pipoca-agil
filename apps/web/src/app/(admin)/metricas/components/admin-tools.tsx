"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui";
import {
  excludeTrackingByDefault,
  setTrackingExcluded,
  TRACKING_EXCLUDED_KEY,
  TRACKING_URL_PARAM,
} from "@/lib/analytics";
import { useLocalStorageValue } from "@/lib/use-local-storage";
import { countEventsBefore, deleteEventsBefore } from "../actions";

type Props = { hash: string };

// Dates are chosen as days in Brasília time (UTC-3, no daylight saving).
const BRASILIA_OFFSET = "-03:00";
const todayInBrasilia = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const formatDay = (day: string) => day.split("-").reverse().join("/");
const startOfDay = (day: string) => `${day}T00:00:00${BRASILIA_OFFSET}`;
const plural = (count: number, one: string, many: string) =>
  `${count.toLocaleString("pt-BR")} ${count === 1 ? one : many}`;

const cardClass =
  "flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-6 text-left shadow-md dark:border-slate-700 dark:bg-slate-800";

function TrackingCard() {
  const preference = useLocalStorageValue(TRACKING_EXCLUDED_KEY);
  const excluded = preference === undefined ? null : preference === "1";

  // Opening this page leaves the browser out of the metrics, unless the
  // person already chose to be counted.
  useEffect(() => excludeTrackingByDefault(), []);

  const toggle = () => setTrackingExcluded(!excluded);

  return (
    <section className={cardClass} aria-labelledby="tracking-title">
      <h2 id="tracking-title" className="text-lg font-bold">
        Suas visitas
      </h2>
      <p className="text-muted-foreground text-sm" aria-live="polite">
        {excluded === null
          ? "Verificando..."
          : excluded
            ? "Este navegador NÃO é contado nas métricas: suas visitas ao site não entram nos números."
            : "Este navegador é contado nas métricas como um visitante comum."}
      </p>
      <p className="text-muted-foreground text-sm">
        Para a equipe: abrir qualquer página do site com <code>?{TRACKING_URL_PARAM}=1</code> no
        final do endereço (por exemplo <code>/trilhas?{TRACKING_URL_PARAM}=1</code>) deixa aquele
        navegador fora das métricas. Vale para cada navegador e aparelho separadamente.
      </p>
      {excluded !== null && (
        <Button variant="outline" className="self-start" onClick={toggle}>
          {excluded ? "Voltar a contar este navegador" : "Não contar este navegador"}
        </Button>
      )}
    </section>
  );
}

type CleanupState =
  | { step: "idle" }
  | { step: "confirm"; day: string; count: number }
  | { step: "done"; message: string }
  | { step: "error"; message: string };

function CleanupCard({ hash }: Props) {
  const router = useRouter();
  const [day, setDay] = useState(todayInBrasilia);
  const [state, setState] = useState<CleanupState>({ step: "idle" });
  const [isPending, startTransition] = useTransition();

  const preview = () =>
    startTransition(async () => {
      const result = await countEventsBefore(hash, startOfDay(day));
      setState(
        result.ok
          ? { step: "confirm", day, count: result.count }
          : { step: "error", message: result.message },
      );
    });

  const confirmDelete = (confirmedDay: string) =>
    startTransition(async () => {
      const result = await deleteEventsBefore(hash, startOfDay(confirmedDay));
      if (!result.ok) {
        setState({ step: "error", message: result.message });
        return;
      }
      setState({
        step: "done",
        message: `${plural(result.count, "evento apagado", "eventos apagados")}. Os números da página já foram atualizados.`,
      });
      router.refresh();
    });

  return (
    <section className={cardClass} aria-labelledby="cleanup-title">
      <h2 id="cleanup-title" className="text-lg font-bold">
        Apagar eventos antigos
      </h2>
      <p className="text-muted-foreground text-sm">
        Use antes de começar os testes com usuários, para tirar das métricas as visitas de robôs e
        os testes da equipe. Apaga visitas, cliques e eventos de vídeo gravados{" "}
        <strong>antes do dia escolhido</strong> (a partir de 00h, horário de Brasília). As respostas
        do formulário de feedback <strong>não</strong> são apagadas. Não dá para desfazer.
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Apagar eventos gravados antes de
          <input
            type="date"
            value={day}
            max={todayInBrasilia()}
            onChange={(event) => {
              setDay(event.target.value);
              setState({ step: "idle" });
            }}
            className="rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-600 dark:bg-slate-900"
          />
        </label>
        <Button variant="outline" onClick={preview} disabled={!day || isPending}>
          {isPending && state.step !== "confirm" ? "Contando..." : "Ver quantos seriam apagados"}
        </Button>
      </div>

      <div aria-live="polite" className="text-sm">
        {state.step === "confirm" &&
          (state.count === 0 ? (
            <p>Não há eventos gravados antes de {formatDay(state.day)}. Nada a apagar.</p>
          ) : (
            <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-900">
              <p>
                <strong>{plural(state.count, "evento", "eventos")}</strong> gravados antes de{" "}
                {formatDay(state.day)} serão apagados para sempre.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="destructive"
                  onClick={() => confirmDelete(state.day)}
                  disabled={isPending}
                >
                  {isPending ? "Apagando..." : `Apagar ${plural(state.count, "evento", "eventos")}`}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setState({ step: "idle" })}
                  disabled={isPending}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          ))}
        {state.step === "done" && <p className="text-green-700">{state.message}</p>}
        {state.step === "error" && <p className="text-red-700">{state.message}</p>}
      </div>
    </section>
  );
}

export function AdminTools({ hash }: Props) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <TrackingCard />
      <CleanupCard hash={hash} />
    </div>
  );
}
