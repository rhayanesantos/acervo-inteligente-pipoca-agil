"use client";

import { useMemo, useState } from "react";
import { Star } from "lucide-react";
import type { FeedbackForm, FeedbackResponse, Trail } from "@acervo/schemas";

import { Button } from "@/components/ui";
import { type CompactEvents, expandEvents } from "@/lib/compact-events";
import {
  addDays,
  computeMetrics,
  dayInTimeZone,
  describeRange,
  formatDateTime,
  formatDecimal,
  formatMinutes,
  formatNumber,
  type Metrics,
  type Period,
  PERIOD_OPTIONS,
  type QuestionAnswers,
} from "../lib/compute";
import { Bar, Notice, plural, Section } from "./ui-parts";

export type LoadProblems = { events?: string; trails?: string; feedback?: string };

type Props = {
  compactedEvents: CompactEvents | null;
  trails: Trail[];
  feedbackForm: FeedbackForm | null;
  feedbackResponses: FeedbackResponse[] | null;
  /** Hora em que o servidor montou a página: "hoje" é o dia dela. */
  now: number;
  problems: LoadProblems;
};

const NO_VISITS = "Ainda não há visitas neste período.";

export function MetricasDashboard({
  compactedEvents,
  trails,
  feedbackForm,
  feedbackResponses,
  now,
  problems,
}: Props) {
  const today = dayInTimeZone(now);
  const [period, setPeriod] = useState<Period>({
    key: "7d",
    from: addDays(today, -6),
    to: today,
  });

  const events = useMemo(
    () => (compactedEvents ? expandEvents(compactedEvents) : []),
    [compactedEvents],
  );
  const metrics = useMemo(
    () =>
      computeMetrics({
        events,
        trails,
        feedbackForm,
        feedbackResponses: feedbackResponses ?? [],
        period,
        now,
      }),
    [events, trails, feedbackForm, feedbackResponses, period, now],
  );

  const eventsLoaded = !problems.events;
  const hasVisits = metrics.summary.visitors > 0;

  return (
    <div className="flex flex-col gap-6">
      <PeriodPicker period={period} onChange={setPeriod} today={today} />
      <p className="text-muted-foreground -mt-3 text-sm" aria-live="polite">
        Mostrando {describeRange(metrics.range, now)} (horário de Brasília).
      </p>

      {problems.events && <Notice tone="warning">{problems.events}</Notice>}
      {problems.trails && <Notice tone="warning">{problems.trails}</Notice>}

      <SummaryCards
        metrics={metrics}
        eventsLoaded={eventsLoaded}
        feedbackLoaded={!problems.feedback}
      />
      <p className="text-muted-foreground -mt-3 text-sm">
        Pessoas = navegadores. A mesma pessoa no celular e no computador conta duas vezes.
      </p>

      {eventsLoaded && (
        <>
          <Section
            id="funil"
            title="Até onde as pessoas chegam"
            help="Cada etapa mostra quantas pessoas chegaram até ali."
          >
            {hasVisits ? <Funnel metrics={metrics} /> : <Notice>{NO_VISITS}</Notice>}
          </Section>

          <Section
            id="trilhas"
            title="Trilhas"
            help="Quantas pessoas entraram em cada trilha e assistiram os vídeos dela."
          >
            {hasVisits ? <TrailList metrics={metrics} /> : <Notice>{NO_VISITS}</Notice>}
          </Section>

          <Section
            id="videos"
            title="Vídeos"
            help="Os vídeos que as pessoas assistiram, do mais começado para o menos."
          >
            <VideoList metrics={metrics} />
          </Section>
        </>
      )}

      <Section id="avaliacoes" title="O que as pessoas disseram">
        {problems.feedback ? (
          <Notice tone="warning">{problems.feedback}</Notice>
        ) : (
          <Feedback metrics={metrics} />
        )}
      </Section>

      {eventsLoaded && (
        <Section
          id="botoes"
          title="Botões mais clicados"
          help="Quantas pessoas clicaram em cada botão (e quantos cliques, no total)."
        >
          <ButtonList metrics={metrics} />
        </Section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function PeriodPicker({
  period,
  onChange,
  today,
}: {
  period: Period;
  onChange: (period: Period) => void;
  today: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Período" className="flex flex-wrap gap-2">
        {PERIOD_OPTIONS.map((option) => {
          const selected = period.key === option.key;
          const discreet = option.key === "custom";
          return (
            <Button
              key={option.key}
              type="button"
              variant={selected ? "default" : discreet ? "ghost" : "outline"}
              size={discreet && !selected ? "sm" : "default"}
              aria-pressed={selected}
              className={discreet && !selected ? "text-muted-foreground self-center" : "h-9 px-4"}
              onClick={() => onChange({ ...period, key: option.key })}
            >
              {option.label}
            </Button>
          );
        })}
      </div>

      {period.key === "custom" && (
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <label className="flex flex-col gap-1 font-medium">
            De
            <input
              type="date"
              value={period.from ?? ""}
              max={today}
              onChange={(e) => onChange({ ...period, from: e.target.value })}
              className="border-input bg-background rounded-lg border px-3 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-1 font-medium">
            Até
            <input
              type="date"
              value={period.to ?? ""}
              max={today}
              onChange={(e) => onChange({ ...period, to: e.target.value })}
              className="border-input bg-background rounded-lg border px-3 py-1.5"
            />
          </label>
        </div>
      )}
    </div>
  );
}

function SummaryCards({
  metrics,
  eventsLoaded,
  feedbackLoaded,
}: {
  metrics: Metrics;
  eventsLoaded: boolean;
  feedbackLoaded: boolean;
}) {
  const { summary } = metrics;
  const peopleValue = (value: number) => (eventsLoaded ? formatNumber(value) : "—");
  const cards = [
    { label: "Pessoas que visitaram", value: peopleValue(summary.visitors) },
    { label: "Começaram uma trilha", value: peopleValue(summary.startedTrail) },
    { label: "Assistiram um vídeo até o fim", value: peopleValue(summary.completedVideo) },
    {
      label: "Nota média",
      value:
        feedbackLoaded && summary.averageRating !== null
          ? formatDecimal(summary.averageRating)
          : "—",
      detail: !feedbackLoaded
        ? "não carregou"
        : summary.ratingCount === 0
          ? "ninguém avaliou ainda"
          : `de 5, em ${plural(summary.ratingCount, "resposta", "respostas")}`,
    },
  ];

  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => (
        <li
          key={card.label}
          className="bg-card ring-foreground/10 flex flex-col gap-1 rounded-xl p-4 ring-1 md:p-5"
        >
          <span className="text-3xl font-bold md:text-4xl">{card.value}</span>
          <span className="text-sm leading-snug font-medium">{card.label}</span>
          {card.detail && <span className="text-muted-foreground text-xs">{card.detail}</span>}
        </li>
      ))}
    </ul>
  );
}

function Funnel({ metrics }: { metrics: Metrics }) {
  return (
    <ol className="flex flex-col gap-4">
      {metrics.funnel.map((step, index) => (
        <li key={step.key} className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium">
              <span className="text-muted-foreground mr-1.5">{index + 1}.</span>
              {step.label}
            </span>
            <span className="text-sm">
              <strong className="text-base">{formatNumber(step.people)}</strong>{" "}
              {step.key === "feedback"
                ? step.people === 1
                  ? "resposta"
                  : "respostas"
                : step.people === 1
                  ? "pessoa"
                  : "pessoas"}
              {step.percent !== null && (
                <span className="text-muted-foreground"> · {step.percent}%</span>
              )}
            </span>
          </div>
          <Bar percent={step.percent ?? 0} />
        </li>
      ))}
      <li className="text-muted-foreground text-xs">
        A % é sempre sobre quem visitou o site. A última etapa conta as avaliações enviadas: cada
        navegador pode avaliar uma vez cada trilha.
      </li>
    </ol>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-lg font-bold">{value}</span>
      <span className="text-muted-foreground text-xs leading-snug">{label}</span>
    </div>
  );
}

function TrailList({ metrics }: { metrics: Metrics }) {
  if (metrics.trails.length === 0) return <Notice>Nenhuma trilha encontrada.</Notice>;
  return (
    <ul className="divide-border flex flex-col divide-y">
      {metrics.trails.map((trail) => (
        <li
          key={trail.trailId}
          className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 md:flex-row md:items-center"
        >
          <span className="font-semibold md:w-2/5">{trail.title}</span>
          <div className="grid flex-1 grid-cols-3 gap-2">
            <Stat label="entraram" value={formatNumber(trail.entered)} />
            <Stat label="deram play" value={formatNumber(trail.played)} />
            <Stat label="terminaram algum vídeo" value={formatNumber(trail.completed)} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Lista que mostra só os primeiros itens, com um botão "Ver todos". */
function useShowAll<T>(items: T[], initial: number, allLabel = "Ver todos") {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? items : items.slice(0, initial);
  const toggle =
    items.length > initial ? (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => setShowAll(!showAll)}
      >
        {showAll ? "Mostrar menos" : `${allLabel} (${items.length})`}
      </Button>
    ) : null;
  return { visible, toggle };
}

function VideoList({ metrics }: { metrics: Metrics }) {
  const { visible, toggle } = useShowAll(metrics.videos, 10);
  if (metrics.videos.length === 0) {
    return <Notice>Ninguém deu play em vídeos neste período.</Notice>;
  }
  return (
    <div className="flex flex-col gap-3">
      <ol className="divide-border flex flex-col divide-y">
        {visible.map((video) => (
          <li
            key={video.videoId}
            className="flex flex-col gap-2 py-3 first:pt-0 md:flex-row md:items-center"
          >
            <div className="flex flex-col md:w-2/5">
              <span className="font-semibold">{video.title}</span>
              {video.trailTitle && (
                <span className="text-muted-foreground text-xs">{video.trailTitle}</span>
              )}
            </div>
            <div className="grid flex-1 grid-cols-3 gap-2">
              <Stat label="começaram" value={formatNumber(video.started)} />
              <Stat
                label="terminaram"
                value={`${formatNumber(video.completed)}${video.completedPercent !== null ? ` (${video.completedPercent}%)` : ""}`}
              />
              <Stat
                label="tempo médio assistido"
                value={
                  video.averageWatchSeconds !== null
                    ? formatMinutes(video.averageWatchSeconds)
                    : "—"
                }
              />
            </div>
          </li>
        ))}
      </ol>
      {toggle}
      <p className="text-muted-foreground text-xs">
        Tempo médio assistido: soma dos trechos entre o play e a pausa (ou o fim do vídeo), por
        pessoa. “—” quando não deu para medir.
      </p>
    </div>
  );
}

function Feedback({ metrics }: { metrics: Metrics }) {
  const { ratings, openAnswers } = metrics;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">
          Notas ({plural(ratings.total, "resposta", "respostas")}
          {ratings.average !== null && `, média ${formatDecimal(ratings.average)}`})
        </h3>
        {ratings.total === 0 ? (
          <Notice>Ninguém deu nota neste período.</Notice>
        ) : (
          <ol className="flex flex-col gap-2">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = ratings.counts[stars - 1] ?? 0;
              const percent = Math.round((count / ratings.total) * 100);
              return (
                <li
                  key={stars}
                  className="grid grid-cols-[5.5rem_1fr_4.5rem] items-center gap-3 text-sm"
                >
                  <span className="flex items-center gap-1" aria-label={`${stars} estrelas`}>
                    {stars}
                    <Star className="fill-primary text-primary size-4" aria-hidden="true" />
                  </span>
                  <Bar percent={percent} />
                  <span className="text-right">
                    <strong>{formatNumber(count)}</strong>
                    <span className="text-muted-foreground"> · {percent}%</span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {openAnswers.map((question) => (
        <QuestionBlock key={question.questionId} question={question} />
      ))}
    </div>
  );
}

function QuestionBlock({ question }: { question: QuestionAnswers }) {
  const { visible, toggle } = useShowAll(question.answers, 5, "Ver todas");
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-semibold">
        {question.label}{" "}
        <span className="text-muted-foreground font-normal">
          ({plural(question.answers.length, "resposta", "respostas")})
        </span>
      </h3>
      {question.answers.length === 0 ? (
        <Notice>Ninguém respondeu esta pergunta neste período.</Notice>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((answer, index) => (
            <li key={index} className="bg-muted rounded-lg px-4 py-3">
              <p className="text-sm whitespace-pre-line">{answer.text}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {formatDateTime(answer.date)}
                {answer.trailTitle && ` · ${answer.trailTitle}`}
              </p>
            </li>
          ))}
        </ul>
      )}
      {toggle}
    </div>
  );
}

function ButtonList({ metrics }: { metrics: Metrics }) {
  const { visible, toggle } = useShowAll(metrics.buttons, 8);
  if (metrics.buttons.length === 0) return <Notice>Ninguém clicou em botões neste período.</Notice>;
  const top = metrics.buttons[0]?.people ?? 1;
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3">
        {visible.map((button) => (
          <li key={button.buttonId} className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="font-medium [overflow-wrap:anywhere]">{button.label}</span>
              <span>
                <strong>{plural(button.people, "pessoa", "pessoas")}</strong>
                <span className="text-muted-foreground">
                  {" "}
                  · {plural(button.clicks, "clique", "cliques")}
                </span>
              </span>
            </div>
            <Bar percent={(button.people / top) * 100} className="bg-chart-3" />
          </li>
        ))}
      </ol>
      {toggle}
    </div>
  );
}
