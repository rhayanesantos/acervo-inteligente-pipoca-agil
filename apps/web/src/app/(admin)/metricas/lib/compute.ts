import type { AnalyticsEvent, FeedbackForm, FeedbackResponse, Trail } from "@acervo/schemas";
import { formatTrailName } from "./trail-name";

/**
 * Cálculos da página /metricas. Tudo aqui são funções puras (sem React, sem
 * API), para poder testar com vitest.
 *
 * "Pessoa" = navegador: o userId, ou, se vazio, o anonymousId que o site guarda
 * no navegador. A mesma pessoa no celular e no computador conta duas vezes.
 */

export const TIME_ZONE = "America/Sao_Paulo";
export const RATING_QUESTION_ID = "feedback-question-global-trail-01";

// ---------------------------------------------------------------------------
// Período
// ---------------------------------------------------------------------------

export type PeriodKey = "today" | "7d" | "30d" | "all" | "custom";

/** Dias no formato AAAA-MM-DD, no fuso de São Paulo. */
export type Period = { key: PeriodKey; from?: string; to?: string };

/** Intervalo em milissegundos: início incluído, fim excluído; null = sem limite. */
export type DateRange = { start: number | null; end: number | null };

export const PERIOD_OPTIONS: { key: PeriodKey; label: string }[] = [
  { key: "today", label: "Hoje" },
  { key: "7d", label: "Últimos 7 dias" },
  { key: "30d", label: "Últimos 30 dias" },
  { key: "all", label: "Tudo" },
  { key: "custom", label: "Personalizado" },
];

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** O dia (AAAA-MM-DD) de um instante, no fuso de São Paulo. */
export function dayInTimeZone(time: Date | number, timeZone = TIME_ZONE): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(time));
}

/** Soma dias a um dia AAAA-MM-DD (aritmética de calendário, sem fuso). */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Diferença do fuso para UTC, em minutos (São Paulo hoje: -180). */
function offsetMinutes(time: number, timeZone: string): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(new Date(time))
    .find((part) => part.type === "timeZoneName")?.value;
  const match = name?.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!match) return 0; // "GMT" puro = UTC
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

/** O instante em que um dia começa (00h) no fuso indicado. */
export function startOfDay(day: string, timeZone = TIME_ZONE): number {
  const utcMidnight = new Date(`${day}T00:00:00Z`).getTime();
  // Usa a diferença do meio-dia, que não cai numa troca de horário de verão.
  const offset = offsetMinutes(utcMidnight + 12 * 3600_000, timeZone);
  return utcMidnight - offset * 60_000;
}

export function periodRange(period: Period, now: Date | number): DateRange {
  const today = dayInTimeZone(now);
  switch (period.key) {
    case "today":
      return { start: startOfDay(today), end: null };
    case "7d":
      return { start: startOfDay(addDays(today, -6)), end: null };
    case "30d":
      return { start: startOfDay(addDays(today, -29)), end: null };
    case "all":
      return { start: null, end: null };
    case "custom": {
      let from = period.from && DAY_RE.test(period.from) ? period.from : null;
      let to = period.to && DAY_RE.test(period.to) ? period.to : null;
      if (from && to && from > to) [from, to] = [to, from];
      return {
        start: from ? startOfDay(from) : null,
        end: to ? startOfDay(addDays(to, 1)) : null,
      };
    }
  }
}

export function isInRange(time: number, { start, end }: DateRange): boolean {
  if (Number.isNaN(time)) return false;
  if (start !== null && time < start) return false;
  if (end !== null && time >= end) return false;
  return true;
}

const toTime = (value: Date | string | number | null | undefined): number =>
  value === null || value === undefined ? NaN : new Date(value).getTime();

// ---------------------------------------------------------------------------
// Eventos e pessoas
// ---------------------------------------------------------------------------

/** Páginas da equipe, que não entram nas contagens. */
const EXCLUDED_PATHS = ["/metricas", "/privacidade"];

export function normalizePath(path: string | null | undefined): string {
  if (!path) return "";
  let clean = path.split(/[?#]/)[0] ?? "";
  if (clean.length > 1) clean = clean.replace(/\/+$/, "");
  return clean;
}

export function isExcludedPath(path: string | null | undefined): boolean {
  const clean = normalizePath(path);
  return EXCLUDED_PATHS.some((p) => clean === p || clean.startsWith(`${p}/`));
}

/** "/trilhas/product-owner" → "product-owner"; outras páginas → null. */
export function trailIdFromPath(path: string | null | undefined): string | null {
  const match = normalizePath(path).match(/^\/trilhas\/([^/]+)$/);
  return match ? decodeURIComponent(match[1]!) : null;
}

export function personKey(event: Pick<AnalyticsEvent, "userId" | "anonymousId">): string | null {
  return event.userId || event.anonymousId || null;
}

const textProperty = (event: AnalyticsEvent, key: string): string | null => {
  const value = event.properties?.[key];
  return typeof value === "string" && value !== "" ? value : null;
};
export const buttonIdOf = (event: AnalyticsEvent) => textProperty(event, "buttonId");
export const videoIdOf = (event: AnalyticsEvent) => textProperty(event, "videoId");
const videoTitleOf = (event: AnalyticsEvent) => textProperty(event, "videoTitle");

/**
 * Os eventos que contam: dentro do período, fora das páginas da equipe e com
 * alguém identificável.
 */
export function eventsInPeriod(events: AnalyticsEvent[], range: DateRange): AnalyticsEvent[] {
  return events.filter(
    (event) =>
      personKey(event) !== null &&
      !isExcludedPath(event.pagePath) &&
      isInRange(toTime(event.createdAt), range),
  );
}

/** Quantas pessoas diferentes têm pelo menos um evento que satisfaz `test`. */
export function countPeople(
  events: AnalyticsEvent[],
  test: (event: AnalyticsEvent) => boolean = () => true,
): number {
  const people = new Set<string>();
  for (const event of events) {
    const key = personKey(event);
    if (key && test(event)) people.add(key);
  }
  return people.size;
}

const isPageView = (e: AnalyticsEvent) => e.eventName === "page_view";
const isTrailListView = (e: AnalyticsEvent) =>
  isPageView(e) && normalizePath(e.pagePath) === "/trilhas";
const isTrailView = (e: AnalyticsEvent) => isPageView(e) && trailIdFromPath(e.pagePath) !== null;
const isPlay = (e: AnalyticsEvent) => e.eventName === "video_play";
const isComplete = (e: AnalyticsEvent) => e.eventName === "video_complete";

// ---------------------------------------------------------------------------
// Trilhas e vídeos (nomes legíveis)
// ---------------------------------------------------------------------------

export type Catalog = {
  trails: { id: string; title: string }[];
  trailTitle: Map<string, string>;
  /** videoId → vídeo, com a trilha a que pertence. */
  videos: Map<string, { title: string; trailId: string; durationInSeconds: number | null }>;
  /** id do item da trilha (usado como buttonId ao escolher um vídeo) → vídeo. */
  items: Map<string, { videoTitle: string; trailId: string }>;
};

export function buildCatalog(trails: Trail[]): Catalog {
  const catalog: Catalog = {
    trails: [],
    trailTitle: new Map(),
    videos: new Map(),
    items: new Map(),
  };
  for (const trail of trails) {
    // Nome legível ("TRILHA PRODUCT OWNER" → "Product Owner") em toda a página.
    const title = formatTrailName(trail.title);
    catalog.trails.push({ id: trail.id, title });
    catalog.trailTitle.set(trail.id, title);
    for (const item of trail.items ?? []) {
      const video = item.content;
      if (!video) continue;
      catalog.items.set(item.id, { videoTitle: video.title, trailId: trail.id });
      if (!catalog.videos.has(video.id)) {
        catalog.videos.set(video.id, {
          title: video.title,
          trailId: trail.id,
          durationInSeconds: video.durationInSeconds ?? null,
        });
      }
    }
  }
  return catalog;
}

const trailName = (catalog: Catalog, trailId: string) => catalog.trailTitle.get(trailId) ?? trailId;

/** A trilha de um evento de vídeo: pela página onde ele aconteceu, ou pelo vídeo. */
function trailOfVideoEvent(event: AnalyticsEvent, catalog: Catalog): string | null {
  const fromPath = trailIdFromPath(event.pagePath);
  if (fromPath) return fromPath;
  const videoId = videoIdOf(event);
  return (videoId && catalog.videos.get(videoId)?.trailId) || null;
}

// ---------------------------------------------------------------------------
// Avaliações (feedback)
// ---------------------------------------------------------------------------

export function responsesInPeriod(
  responses: FeedbackResponse[],
  range: DateRange,
): FeedbackResponse[] {
  return responses.filter(
    (response) => !response.deletedAt && isInRange(toTime(response.createdAt), range),
  );
}

const ratingOf = (response: FeedbackResponse): number | null => {
  const answer = response.answers?.find((a) => a.questionId === RATING_QUESTION_ID && !a.deletedAt);
  const value = Number(answer?.value);
  return Number.isInteger(value) && value >= 1 && value <= 5 ? value : null;
};

export type Ratings = {
  /** counts[0] = notas 1, ..., counts[4] = notas 5 */
  counts: [number, number, number, number, number];
  total: number;
  average: number | null;
};

export function computeRatings(responses: FeedbackResponse[]): Ratings {
  const counts: Ratings["counts"] = [0, 0, 0, 0, 0];
  let sum = 0;
  let total = 0;
  for (const response of responses) {
    const rating = ratingOf(response);
    if (rating === null) continue;
    counts[rating - 1]! += 1;
    sum += rating;
    total += 1;
  }
  return { counts, total, average: total > 0 ? sum / total : null };
}

export type OpenAnswer = { text: string; date: number; trailTitle: string | null };
export type QuestionAnswers = { questionId: string; label: string; answers: OpenAnswer[] };

/** Respostas das outras perguntas, agrupadas por pergunta, mais recentes primeiro. */
export function computeOpenAnswers(
  form: FeedbackForm | null,
  responses: FeedbackResponse[],
  catalog: Catalog,
): QuestionAnswers[] {
  const questions = [...(form?.questions ?? [])]
    .filter((q) => q.id !== RATING_QUESTION_ID && !q.deletedAt)
    .sort((a, b) => a.position - b.position);

  return questions.map((question) => {
    const optionLabel = new Map((question.options ?? []).map((o) => [o.id, o.label]));
    const answers: OpenAnswer[] = [];
    for (const response of responses) {
      for (const answer of response.answers ?? []) {
        if (answer.questionId !== question.id || answer.deletedAt) continue;
        let text = "";
        if (answer.selectedOptionIds?.length) {
          text = answer.selectedOptionIds.map((id) => optionLabel.get(id) ?? id).join(", ");
        } else if (typeof answer.value === "boolean") {
          text = answer.value ? "Sim" : "Não";
        } else if (answer.value !== null && answer.value !== undefined) {
          text = String(answer.value).trim();
        }
        if (!text) continue;
        answers.push({
          text,
          date: toTime(response.createdAt),
          trailTitle:
            response.contentType === "TRAIL" && response.contentId
              ? trailName(catalog, response.contentId)
              : null,
        });
      }
    }
    answers.sort((a, b) => b.date - a.date);
    return { questionId: question.id, label: question.label, answers };
  });
}

// ---------------------------------------------------------------------------
// Funil e números do topo
// ---------------------------------------------------------------------------

export type FunnelStep = { key: string; label: string; people: number; percent: number | null };

export function percentOf(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

/**
 * Cada etapa conta as pessoas que fizeram aquilo no período. A última etapa
 * conta respostas da avaliação: elas não guardam o navegador, então não dá
 * para saber quem respondeu (cada navegador responde uma vez por trilha).
 */
export function computeFunnel(events: AnalyticsEvent[], feedbackResponses: number): FunnelStep[] {
  const steps = [
    { key: "visited", label: "Visitaram o site", people: countPeople(events, isPageView) },
    {
      key: "trail-list",
      label: "Abriram a lista de trilhas",
      people: countPeople(events, isTrailListView),
    },
    { key: "trail", label: "Entraram numa trilha", people: countPeople(events, isTrailView) },
    { key: "play", label: "Deram play num vídeo", people: countPeople(events, isPlay) },
    { key: "complete", label: "Terminaram um vídeo", people: countPeople(events, isComplete) },
    { key: "feedback", label: "Responderam a avaliação", people: feedbackResponses },
  ];
  const first = steps[0]!.people;
  return steps.map((step) => ({ ...step, percent: percentOf(step.people, first) }));
}

export type Summary = {
  visitors: number;
  startedTrail: number;
  completedVideo: number;
  averageRating: number | null;
  ratingCount: number;
};

export function computeSummary(events: AnalyticsEvent[], ratings: Ratings): Summary {
  return {
    visitors: countPeople(events, isPageView),
    startedTrail: countPeople(events, isTrailView),
    completedVideo: countPeople(events, isComplete),
    averageRating: ratings.average,
    ratingCount: ratings.total,
  };
}

// ---------------------------------------------------------------------------
// Por trilha
// ---------------------------------------------------------------------------

export type TrailStats = {
  trailId: string;
  title: string;
  entered: number;
  played: number;
  completed: number;
};

export function computeTrailStats(events: AnalyticsEvent[], catalog: Catalog): TrailStats[] {
  const people = new Map<
    string,
    { entered: Set<string>; played: Set<string>; completed: Set<string> }
  >();
  const ensure = (trailId: string) => {
    let entry = people.get(trailId);
    if (!entry) {
      entry = { entered: new Set(), played: new Set(), completed: new Set() };
      people.set(trailId, entry);
    }
    return entry;
  };
  for (const trail of catalog.trails) ensure(trail.id);

  for (const event of events) {
    const person = personKey(event);
    if (!person) continue;
    if (isTrailView(event)) ensure(trailIdFromPath(event.pagePath)!).entered.add(person);
    else if (isPlay(event) || isComplete(event)) {
      const trailId = trailOfVideoEvent(event, catalog);
      if (!trailId) continue;
      const entry = ensure(trailId);
      (isPlay(event) ? entry.played : entry.completed).add(person);
    }
  }

  return [...people.entries()].map(([trailId, sets]) => ({
    trailId,
    title: trailName(catalog, trailId),
    entered: sets.entered.size,
    played: sets.played.size,
    completed: sets.completed.size,
  }));
}

// ---------------------------------------------------------------------------
// Por vídeo
// ---------------------------------------------------------------------------

const eventTime = (event: AnalyticsEvent) => {
  // occurredAt é a hora no navegador, mais exata; createdAt é quando chegou à API.
  const occurred = toTime(event.occurredAt);
  return Number.isNaN(occurred) ? toTime(event.createdAt) : occurred;
};

/**
 * Segundos assistidos por pessoa, para cada vídeo: soma os trechos do play
 * até a pausa ou o fim do vídeo. Corrige o cálculo antigo, que não ordenava os
 * eventos pela hora, ignorava o fim do vídeo e às vezes media de uma pausa a outra.
 * Um play seguido de outro play (o YouTube repete o play depois de carregar)
 * continua o mesmo trecho. Um trecho nunca passa da duração do vídeo.
 */
export function watchSecondsByVideo(
  events: AnalyticsEvent[],
  durations: Map<string, number | null> = new Map(),
): Map<string, Map<string, number>> {
  const byPersonVideo = new Map<string, AnalyticsEvent[]>();
  for (const event of events) {
    if (!["video_play", "video_paused", "video_complete"].includes(event.eventName)) continue;
    const person = personKey(event);
    const videoId = videoIdOf(event);
    if (!person || !videoId) continue;
    const key = JSON.stringify([videoId, person]);
    const list = byPersonVideo.get(key);
    if (list) list.push(event);
    else byPersonVideo.set(key, [event]);
  }

  const result = new Map<string, Map<string, number>>();
  for (const [key, list] of byPersonVideo) {
    const [videoId, person] = JSON.parse(key) as [string, string];
    const limit = durations.get(videoId) ?? null;
    const sorted = [...list].sort((a, b) => eventTime(a) - eventTime(b));
    let openedAt: number | null = null;
    let seconds = 0;
    for (const event of sorted) {
      const time = eventTime(event);
      if (event.eventName === "video_play") {
        openedAt ??= time;
      } else if (openedAt !== null) {
        let segment = Math.max(0, (time - openedAt) / 1000);
        if (limit) segment = Math.min(segment, limit);
        seconds += segment;
        openedAt = null;
      }
    }
    if (seconds <= 0) continue;
    let perPerson = result.get(videoId);
    if (!perPerson) result.set(videoId, (perPerson = new Map()));
    perPerson.set(person, seconds);
  }
  return result;
}

export type VideoStats = {
  videoId: string;
  title: string;
  trailTitle: string | null;
  started: number;
  completed: number;
  completedPercent: number | null;
  /** Média por pessoa que teve tempo medido; null se não deu para medir. */
  averageWatchSeconds: number | null;
};

export function computeVideoStats(events: AnalyticsEvent[], catalog: Catalog): VideoStats[] {
  const stats = new Map<
    string,
    { started: Set<string>; completed: Set<string>; title: string | null; trailId: string | null }
  >();
  for (const event of events) {
    if (!isPlay(event) && !isComplete(event)) continue;
    const person = personKey(event);
    const videoId = videoIdOf(event);
    if (!person || !videoId) continue;
    let entry = stats.get(videoId);
    if (!entry) {
      entry = { started: new Set(), completed: new Set(), title: null, trailId: null };
      stats.set(videoId, entry);
    }
    entry.title ??= videoTitleOf(event);
    entry.trailId ??= trailOfVideoEvent(event, catalog);
    (isPlay(event) ? entry.started : entry.completed).add(person);
  }

  const durations = new Map([...catalog.videos].map(([id, v]) => [id, v.durationInSeconds]));
  const watched = watchSecondsByVideo(events, durations);

  return [...stats.entries()]
    .map(([videoId, entry]) => {
      const known = catalog.videos.get(videoId);
      const trailId = known?.trailId ?? entry.trailId;
      const seconds = [...(watched.get(videoId)?.values() ?? [])];
      return {
        videoId,
        title: known?.title ?? entry.title ?? videoId,
        trailTitle: trailId ? trailName(catalog, trailId) : null,
        started: entry.started.size,
        completed: entry.completed.size,
        completedPercent: percentOf(entry.completed.size, entry.started.size),
        averageWatchSeconds:
          seconds.length > 0 ? seconds.reduce((a, b) => a + b, 0) / seconds.length : null,
      };
    })
    .sort(
      (a, b) =>
        b.started - a.started || b.completed - a.completed || a.title.localeCompare(b.title),
    );
}

// ---------------------------------------------------------------------------
// Cliques
// ---------------------------------------------------------------------------

/** Nome em português de cada botão (veja os trackButtonClick do site). */
export function describeButton(buttonId: string, catalog: Catalog): string {
  switch (buttonId) {
    case "button-cta-hero-explorar-trilhas":
      return "Explorar trilhas (topo da página inicial)";
    case "button-cta-reforco-explorar-trilhas":
      return "Explorar trilhas (final da página inicial)";
    case "trilha-voltar":
      return "Voltar (da trilha para a lista de trilhas)";
  }

  const startTrail = buttonId.match(/^button-cta-explorar-trilha-(.+)$/);
  if (startTrail) return `Iniciar trilha ${trailName(catalog, startTrail[1]!)}`;

  const feedback = buttonId.match(/^button-feedback-(.+)$/);
  if (feedback) return `Abrir avaliação (${trailName(catalog, feedback[1]!)})`;

  // Na página da trilha, escolher um vídeo da lista registra o id do item.
  const item = catalog.items.get(buttonId);
  if (item) return `Escolher o vídeo “${item.videoTitle}” (${trailName(catalog, item.trailId)})`;

  return buttonId;
}

export type ButtonStats = { buttonId: string; label: string; people: number; clicks: number };

export function computeButtonStats(events: AnalyticsEvent[], catalog: Catalog): ButtonStats[] {
  const stats = new Map<string, { people: Set<string>; clicks: number }>();
  for (const event of events) {
    if (event.eventName !== "click") continue;
    const buttonId = buttonIdOf(event);
    const person = personKey(event);
    if (!buttonId || !person) continue;
    let entry = stats.get(buttonId);
    if (!entry) stats.set(buttonId, (entry = { people: new Set(), clicks: 0 }));
    entry.people.add(person);
    entry.clicks += 1;
  }
  return [...stats.entries()]
    .map(([buttonId, { people, clicks }]) => ({
      buttonId,
      label: describeButton(buttonId, catalog),
      people: people.size,
      clicks,
    }))
    .sort((a, b) => b.people - a.people || b.clicks - a.clicks || a.label.localeCompare(b.label));
}

// ---------------------------------------------------------------------------
// Tudo junto
// ---------------------------------------------------------------------------

export type MetricsInput = {
  events: AnalyticsEvent[];
  trails: Trail[];
  feedbackForm: FeedbackForm | null;
  feedbackResponses: FeedbackResponse[];
  period: Period;
  now: Date | number;
};

export function computeMetrics({
  events,
  trails,
  feedbackForm,
  feedbackResponses,
  period,
  now,
}: MetricsInput) {
  const range = periodRange(period, now);
  const catalog = buildCatalog(trails);
  const periodEvents = eventsInPeriod(events, range);
  const responses = responsesInPeriod(feedbackResponses, range);
  const ratings = computeRatings(responses);

  return {
    range,
    summary: computeSummary(periodEvents, ratings),
    funnel: computeFunnel(periodEvents, responses.length),
    trails: computeTrailStats(periodEvents, catalog),
    videos: computeVideoStats(periodEvents, catalog),
    ratings,
    openAnswers: computeOpenAnswers(feedbackForm, responses, catalog),
    buttons: computeButtonStats(periodEvents, catalog),
  };
}
export type Metrics = ReturnType<typeof computeMetrics>;

// ---------------------------------------------------------------------------
// Formatação
// ---------------------------------------------------------------------------

export const formatNumber = (value: number) => value.toLocaleString("pt-BR");

/** 4.25 → "4,3" */
export const formatDecimal = (value: number) =>
  value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Segundos → "2,5 min" (uma casa abaixo de 10 minutos, inteiro acima). */
export function formatMinutes(seconds: number): string {
  const minutes = seconds / 60;
  if (minutes < 0.1) return "menos de 0,1 min";
  if (minutes < 10) return `${formatDecimal(minutes)} min`;
  return `${formatNumber(Math.round(minutes))} min`;
}

/** "2026-12-10" → "10/12/2026" */
export const formatDay = (day: string) => day.split("-").reverse().join("/");

/** Data e hora curtas em São Paulo, por exemplo "10/12/2026 14:05". */
export function formatDateTime(time: number): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(time));
}

/** Texto do período em uso, por exemplo "de 04/12/2026 a 10/12/2026". */
export function describeRange(range: DateRange, now: Date | number): string {
  if (range.start === null && range.end === null) return "desde o início dos registros";
  const from = range.start !== null ? formatDay(dayInTimeZone(range.start)) : null;
  const to = formatDay(dayInTimeZone(range.end !== null ? range.end - 1 : now));
  if (!from) return `até ${to}`;
  return from === to ? `em ${from}` : `de ${from} a ${to}`;
}
