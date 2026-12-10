import { describe, expect, it } from "vitest";
import type { AnalyticsEvent, FeedbackForm, FeedbackResponse, Trail } from "@acervo/schemas";
import {
  addDays,
  buildCatalog,
  computeButtonStats,
  computeFunnel,
  computeMetrics,
  computeOpenAnswers,
  computeRatings,
  computeTrailStats,
  computeVideoStats,
  countPeople,
  describeButton,
  describeRange,
  eventsInPeriod,
  formatDecimal,
  formatMinutes,
  isExcludedPath,
  periodRange,
  startOfDay,
  trailIdFromPath,
  watchSecondsByVideo,
} from "./compute";

// 10/12/2026 às 15h em São Paulo (18h UTC).
const NOW = new Date("2026-12-10T18:00:00Z");

let nextId = 0;
const event = (
  eventName: AnalyticsEvent["eventName"],
  person: string,
  at: string,
  extra: {
    pagePath?: string;
    videoId?: string;
    videoTitle?: string;
    buttonId?: string;
    userId?: string;
  } = {},
): AnalyticsEvent => {
  const createdAt = new Date(at);
  const properties: Record<string, string> = {};
  if (extra.videoId) properties.videoId = extra.videoId;
  if (extra.videoTitle) properties.videoTitle = extra.videoTitle;
  if (extra.buttonId) properties.buttonId = extra.buttonId;
  return {
    id: String(nextId++),
    eventName,
    pagePath: extra.pagePath ?? "/",
    targetId: null,
    userId: extra.userId ?? null,
    anonymousId: person,
    referrer: null,
    properties,
    createdAt,
    updatedAt: createdAt,
    occurredAt: null,
  };
};

const view = (person: string, pagePath: string, at = "2026-12-10T12:00:00Z") =>
  event("page_view", person, at, { pagePath });
const video = (
  name: "video_play" | "video_paused" | "video_complete",
  person: string,
  at: string,
  videoId = "po-video-01",
) =>
  event(name, person, at, {
    pagePath: "/trilhas/product-owner",
    videoId,
    videoTitle: `Título ${videoId}`,
  });

const date = new Date("2026-01-01T00:00:00Z");
const trails: Trail[] = [
  {
    id: "product-owner",
    title: "TRILHA PRODUCT OWNER",
    isPublished: true,
    isActive: true,
    createdAt: date,
    updatedAt: date,
    items: [
      {
        id: "item-po-1",
        trailId: "product-owner",
        contentType: "VIDEO",
        contentId: "po-video-01",
        position: 1,
        isRequired: true,
        isActive: true,
        createdAt: date,
        updatedAt: date,
        content: {
          id: "po-video-01",
          title: "PM vs PO",
          youtubeUrl: "https://youtu.be/x",
          durationInSeconds: 300,
          isActive: true,
          createdAt: date,
          updatedAt: date,
        },
      },
    ],
  },
  {
    id: "agilidade-geral",
    title: "TRILHA AGILIDADE GERAL",
    isPublished: true,
    isActive: true,
    createdAt: date,
    updatedAt: date,
    items: [],
  },
];
const catalog = buildCatalog(trails);

const response = (at: string, answers: Record<string, unknown>, contentId = "product-owner") =>
  ({
    id: `r-${nextId++}`,
    formId: "feedback-form-global-trail",
    contentType: "TRAIL",
    contentId,
    createdAt: new Date(at),
    updatedAt: new Date(at),
    answers: Object.entries(answers).map(([questionId, value], i) => ({
      id: `a-${i}`,
      responseId: "r",
      questionId,
      value,
      createdAt: new Date(at),
      updatedAt: new Date(at),
    })),
  }) as FeedbackResponse;

describe("período (fuso de São Paulo)", () => {
  it("começa à meia-noite de Brasília", () => {
    expect(new Date(startOfDay("2026-12-10")).toISOString()).toBe("2026-12-10T03:00:00.000Z");
  });

  it("calcula Hoje, 7 dias, 30 dias e Tudo", () => {
    expect(periodRange({ key: "today" }, NOW)).toEqual({
      start: startOfDay("2026-12-10"),
      end: null,
    });
    expect(periodRange({ key: "7d" }, NOW).start).toBe(startOfDay("2026-12-04"));
    expect(periodRange({ key: "30d" }, NOW).start).toBe(startOfDay("2026-11-11"));
    expect(periodRange({ key: "all" }, NOW)).toEqual({ start: null, end: null });
  });

  it("usa o dia de São Paulo, não o de UTC, perto da meia-noite", () => {
    // 01h UTC do dia 11 ainda é 22h do dia 10 em São Paulo.
    expect(periodRange({ key: "today" }, new Date("2026-12-11T01:00:00Z")).start).toBe(
      startOfDay("2026-12-10"),
    );
  });

  it("personalizado inclui o último dia inteiro e aceita datas invertidas", () => {
    const range = periodRange({ key: "custom", from: "2026-12-05", to: "2026-12-01" }, NOW);
    expect(range).toEqual({ start: startOfDay("2026-12-01"), end: startOfDay("2026-12-06") });
    expect(describeRange(range, NOW)).toBe("de 01/12/2026 a 05/12/2026");
  });

  it("soma dias atravessando meses", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("filtra eventos pelo período e tira as páginas da equipe", () => {
    const events = [
      view("a", "/", "2026-12-10T03:00:00Z"), // 00h de hoje: entra
      view("b", "/", "2026-12-10T02:59:59Z"), // 23h59 de ontem: fica fora
      view("c", "/metricas"),
      view("d", "/metricas/qualquer"),
      view("e", "/privacidade?x=1"),
      { ...view("f", "/"), anonymousId: null },
    ];
    const kept = eventsInPeriod(events, periodRange({ key: "today" }, NOW));
    expect(kept.map((e) => e.anonymousId)).toEqual(["a"]);
  });
});

describe("pessoas distintas", () => {
  it("conta cada navegador uma vez, preferindo o userId", () => {
    const events = [
      view("anon-1", "/"),
      view("anon-1", "/trilhas"),
      event("page_view", "anon-2", "2026-12-10T12:00:00Z", { userId: "user-1" }),
      event("page_view", "anon-3", "2026-12-10T12:00:00Z", { userId: "user-1" }),
    ];
    expect(countPeople(events)).toBe(2);
  });

  it("reconhece páginas de trilha e da equipe", () => {
    expect(trailIdFromPath("/trilhas/product-owner/")).toBe("product-owner");
    expect(trailIdFromPath("/trilhas")).toBeNull();
    expect(isExcludedPath("/metricas?hash=x")).toBe(true);
    expect(isExcludedPath("/metricas-falsa")).toBe(false);
  });
});

describe("funil", () => {
  it("conta pessoas em cada etapa, com % sobre quem visitou", () => {
    const events = [
      view("a", "/"),
      view("a", "/"),
      view("b", "/"),
      view("c", "/"),
      view("d", "/"),
      view("a", "/trilhas"),
      view("b", "/trilhas"),
      view("a", "/trilhas/product-owner"),
      view("a", "/trilhas/agilidade-geral"),
      view("c", "/trilhas/product-owner"), // entrou direto pelo link
      video("video_play", "a", "2026-12-10T12:01:00Z"),
      video("video_play", "a", "2026-12-10T12:05:00Z"),
      video("video_complete", "a", "2026-12-10T12:06:00Z"),
    ];
    const funnel = computeFunnel(events, 1);
    expect(funnel.map((s) => [s.label, s.people, s.percent])).toEqual([
      ["Visitaram o site", 4, 100],
      ["Abriram a lista de trilhas", 2, 50],
      ["Entraram numa trilha", 2, 50],
      ["Deram play num vídeo", 1, 25],
      ["Terminaram um vídeo", 1, 25],
      ["Responderam a avaliação", 1, 25],
    ]);
  });

  it("sem visitas, não mostra porcentagem", () => {
    expect(computeFunnel([], 0).every((s) => s.percent === null && s.people === 0)).toBe(true);
  });
});

describe("tempo assistido", () => {
  it("soma do play até a pausa ou o fim, em ordem de horário", () => {
    const events = [
      // fora de ordem de propósito
      video("video_complete", "a", "2026-12-10T12:10:00Z"),
      video("video_paused", "a", "2026-12-10T12:01:00Z"),
      video("video_play", "a", "2026-12-10T12:00:00Z"),
      video("video_play", "a", "2026-12-10T12:08:00Z"),
      video("video_play", "a", "2026-12-10T12:09:00Z"), // play repetido: mesmo trecho
    ];
    // 60s + 120s
    expect(watchSecondsByVideo(events).get("po-video-01")?.get("a")).toBe(180);
  });

  it("ignora pausas sem play e limita o trecho à duração do vídeo", () => {
    const events = [
      video("video_paused", "a", "2026-12-10T11:00:00Z"),
      video("video_play", "a", "2026-12-10T12:00:00Z"),
      video("video_paused", "a", "2026-12-10T14:00:00Z"),
      video("video_paused", "a", "2026-12-10T14:00:01Z"),
    ];
    const seconds = watchSecondsByVideo(events, new Map([["po-video-01", 300]]));
    expect(seconds.get("po-video-01")?.get("a")).toBe(300);
  });

  it("usa occurredAt (hora do navegador) quando existe", () => {
    const play = video("video_play", "a", "2026-12-10T12:00:00Z");
    const pause = video("video_paused", "a", "2026-12-10T12:00:30Z");
    pause.occurredAt = new Date("2026-12-10T12:00:20Z");
    expect(watchSecondsByVideo([play, pause]).get("po-video-01")?.get("a")).toBe(20);
  });

  it("tabela de vídeos: pessoas, % que terminaram e média por pessoa", () => {
    const events = [
      video("video_play", "a", "2026-12-10T12:00:00Z"),
      video("video_paused", "a", "2026-12-10T12:01:00Z"),
      video("video_play", "b", "2026-12-10T12:00:00Z"),
      video("video_complete", "b", "2026-12-10T12:03:00Z"),
      video("video_play", "c", "2026-12-10T12:00:00Z", "outro-video"),
    ];
    const [first, second] = computeVideoStats(events, catalog);
    expect(first).toMatchObject({
      videoId: "po-video-01",
      title: "PM vs PO",
      trailTitle: "Product Owner",
      started: 2,
      completed: 1,
      completedPercent: 50,
      averageWatchSeconds: 120,
    });
    expect(second).toMatchObject({
      videoId: "outro-video",
      title: "Título outro-video",
      started: 1,
      averageWatchSeconds: null,
    });
    expect(formatMinutes(120)).toBe("2,0 min");
    expect(formatMinutes(90 * 60)).toBe("90 min");
  });
});

describe("trilhas", () => {
  it("conta pessoas por trilha, com o nome real, incluindo trilhas sem visitas", () => {
    const events = [
      view("a", "/trilhas/product-owner"),
      view("b", "/trilhas/product-owner"),
      video("video_play", "a", "2026-12-10T12:00:00Z"),
      video("video_complete", "a", "2026-12-10T12:05:00Z"),
    ];
    expect(computeTrailStats(events, catalog)).toEqual([
      { trailId: "product-owner", title: "Product Owner", entered: 2, played: 1, completed: 1 },
      { trailId: "agilidade-geral", title: "Agilidade Geral", entered: 0, played: 0, completed: 0 },
    ]);
  });
});

describe("notas e respostas", () => {
  const RATING = "feedback-question-global-trail-01";

  it("distribui as notas de 1 a 5 e calcula a média", () => {
    const ratings = computeRatings([
      response("2026-12-10T12:00:00Z", { [RATING]: 5 }),
      response("2026-12-10T12:00:00Z", { [RATING]: 4 }),
      response("2026-12-10T12:00:00Z", { [RATING]: 4 }),
      response("2026-12-10T12:00:00Z", { [RATING]: "3" }),
      response("2026-12-10T12:00:00Z", { [RATING]: 9 }), // inválida
      response("2026-12-10T12:00:00Z", { outra: "texto" }),
    ]);
    expect(ratings).toEqual({ counts: [0, 0, 1, 2, 1], total: 4, average: 4 });
    expect(formatDecimal(4.25)).toBe("4,3");
    expect(computeRatings([]).average).toBeNull();
  });

  it("filtra as respostas pela data delas", () => {
    const metrics = computeMetrics({
      events: [],
      trails,
      feedbackForm: null,
      feedbackResponses: [
        response("2026-12-10T12:00:00Z", { [RATING]: 5 }),
        response("2026-11-01T12:00:00Z", { [RATING]: 1 }),
      ],
      period: { key: "7d" },
      now: NOW,
    });
    expect(metrics.ratings.total).toBe(1);
    expect(metrics.summary.averageRating).toBe(5);
    expect(metrics.funnel.at(-1)?.people).toBe(1);
  });

  it("agrupa respostas abertas por pergunta, mais recentes primeiro", () => {
    const form = {
      id: "feedback-form-global-trail",
      title: "Avaliação",
      isPublished: true,
      isActive: true,
      createdAt: date,
      updatedAt: date,
      questions: [
        {
          id: "q3",
          formId: "f",
          label: "O que chamou atenção?",
          questionType: "TEXT",
          isRequired: false,
          position: 3,
          createdAt: date,
          updatedAt: date,
        },
        {
          id: "q2",
          formId: "f",
          label: "Por que essa nota?",
          questionType: "TEXT",
          isRequired: false,
          position: 2,
          createdAt: date,
          updatedAt: date,
        },
        {
          id: RATING,
          formId: "f",
          label: "Nota",
          questionType: "STARS",
          isRequired: true,
          position: 1,
          createdAt: date,
          updatedAt: date,
        },
      ],
    } as FeedbackForm;
    const answers = computeOpenAnswers(
      form,
      [
        response("2026-12-08T12:00:00Z", { q2: "antiga", q3: "  " }),
        response("2026-12-09T12:00:00Z", { q2: "nova", q3: null }, "agilidade-geral"),
      ],
      catalog,
    );
    expect(answers.map((q) => [q.label, q.answers.map((a) => a.text)])).toEqual([
      ["Por que essa nota?", ["nova", "antiga"]],
      ["O que chamou atenção?", []],
    ]);
    expect(answers[0]?.answers[0]?.trailTitle).toBe("Agilidade Geral");
  });
});

describe("botões", () => {
  it("traduz os ids dos botões e mantém os desconhecidos", () => {
    expect(describeButton("button-cta-hero-explorar-trilhas", catalog)).toBe(
      "Explorar trilhas (topo da página inicial)",
    );
    expect(describeButton("button-cta-explorar-trilha-product-owner", catalog)).toBe(
      "Iniciar trilha Product Owner",
    );
    expect(describeButton("button-feedback-agilidade-geral", catalog)).toBe(
      "Abrir avaliação (Agilidade Geral)",
    );
    expect(describeButton("item-po-1", catalog)).toBe(
      "Escolher o vídeo “PM vs PO” (Product Owner)",
    );
    expect(describeButton("botao-novo", catalog)).toBe("botao-novo");
  });

  it("ordena por pessoas e conta cliques", () => {
    const click = (person: string, buttonId: string) =>
      event("click", person, "2026-12-10T12:00:00Z", { buttonId });
    const stats = computeButtonStats(
      [click("a", "trilha-voltar"), click("a", "trilha-voltar"), click("a", "x"), click("b", "x")],
      catalog,
    );
    expect(stats.map((s) => [s.label, s.people, s.clicks])).toEqual([
      ["x", 2, 2],
      ["Voltar (da trilha para a lista de trilhas)", 1, 2],
    ]);
  });
});
