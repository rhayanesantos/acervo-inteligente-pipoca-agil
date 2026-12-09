import assert from "node:assert/strict";
import test from "node:test";

process.env.NODE_ENV = "test";
process.env.DEBUG = "false";
process.env.LOG = "false";
process.env.LOG_LEVEL = "silent";
process.env.APP_NAME = "pipoca-agil-test";
process.env.PORT = "3003";
process.env.HOST = "127.0.0.1";
process.env.BASE_URL = "http://127.0.0.1:3003";
process.env.MAX_REQUESTS_PER_MINUTE = "1000";
process.env.ALLOWED_ORIGINS = "http://127.0.0.1:3000";
process.env.DATABASE_URL =
  "postgresql://user:pass@localhost:5432/pipoca_agil_test";
process.env.AUTH_SECRET = "super-secret-for-tests";
process.env.ADMIN_ACCESS_TOKEN = "token-de-teste-6f0d8a8d";

const ADMIN_TOKEN = process.env.ADMIN_ACCESS_TOKEN;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const appModule = require("../app");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const prismaModule = require("../lib/prisma");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const authModule = require("../lib/auth");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const adminTokenModule = require("../lib/admin-token");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const schemasModule = require("../../../packages/schemas");

const app = appModule.default;
const prisma = prismaModule.default as any;
const auth = authModule.auth as any;
const { isValidAdminToken } = adminTokenModule;
const { isBotUserAgent } = schemasModule;

const now = new Date();
const defaultEvent = {
  id: "event-1",
  eventName: "page_view",
  pagePath: "/trilhas",
  targetId: null,
  anonymousId: "anon-1",
  referrer: null,
  properties: { pathname: "/trilhas" },
  occurredAt: now,
  userId: null,
  createdAt: now,
  updatedAt: now,
};

const FEEDBACK_RESPONSES_URL =
  "/api/feedback-forms/feedback-form-global-trail/responses";

const HUMAN_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const restoreFns: Array<() => void> = [];

const stub = <T extends object, K extends keyof T>(
  target: T,
  key: K,
  value: T[K],
) => {
  const original = target[key];
  target[key] = value;
  restoreFns.push(() => {
    target[key] = original;
  });
};

test.beforeEach(() => {
  stub(auth.api, "getSession", async () => null as never);
});

test.afterEach(() => {
  while (restoreFns.length > 0) restoreFns.pop()?.();
});

test.after(async () => {
  await app.close();
});

// --- Leitura protegida por x-admin-token -----------------------------------

for (const url of ["/api/analytics", FEEDBACK_RESPONSES_URL]) {
  test(`GET ${url} sem token responde 401`, async () => {
    stub(prisma.analyticsEvent, "findMany", async () => {
      throw new Error("não deveria ler o banco");
    });
    stub(prisma.feedbackResponse, "findMany", async () => {
      throw new Error("não deveria ler o banco");
    });

    const response = await app.inject({ method: "GET", url });

    assert.equal(response.statusCode, 401);
    const body = response.json();
    assert.equal(body.success, false);
    assert.equal(body.code, 401);
    assert.deepEqual(body.error.errors, [body.message]);
  });

  test(`GET ${url} com token errado responde 403`, async () => {
    stub(prisma.analyticsEvent, "findMany", async () => {
      throw new Error("não deveria ler o banco");
    });
    stub(prisma.feedbackResponse, "findMany", async () => {
      throw new Error("não deveria ler o banco");
    });

    const response = await app.inject({
      method: "GET",
      url,
      headers: { "x-admin-token": "token-errado" },
    });

    assert.equal(response.statusCode, 403);
    const body = response.json();
    assert.equal(body.success, false);
    assert.equal(body.code, 403);
  });
}

test("GET /api/analytics com token correto devolve os eventos", async () => {
  stub(prisma.analyticsEvent, "findMany", async () => [defaultEvent]);

  const response = await app.inject({
    method: "GET",
    url: "/api/analytics",
    headers: { "x-admin-token": ADMIN_TOKEN },
  });

  assert.equal(response.statusCode, 200);
  const body = response.json();
  assert.equal(body.success, true);
  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].id, defaultEvent.id);
});

test("GET /api/feedback-forms/:formId/responses com token correto devolve as respostas", async () => {
  stub(prisma.feedbackResponse, "findMany", async () => []);

  const response = await app.inject({
    method: "GET",
    url: FEEDBACK_RESPONSES_URL,
    headers: { "x-admin-token": ADMIN_TOKEN },
  });

  assert.equal(response.statusCode, 200);
  const body = response.json();
  assert.equal(body.success, true);
  assert.deepEqual(body.data, []);
});

test("isValidAdminToken recusa quando ADMIN_ACCESS_TOKEN não está configurado", () => {
  assert.equal(isValidAdminToken("qualquer", undefined), false);
  assert.equal(isValidAdminToken("qualquer", ""), false);
  assert.equal(isValidAdminToken("", "segredo"), false);
  assert.equal(isValidAdminToken("segredo", "segredo"), true);
  assert.equal(isValidAdminToken("segredo-maior", "segredo"), false);
});

// --- Filtro de robôs -------------------------------------------------------

test("isBotUserAgent reconhece robôs e deixa passar navegadores comuns", () => {
  const bots = [
    "vercel-screenshot/1.0",
    "Mozilla/5.0 (compatible; vercel-screenshot-bot/1.0)",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse",
  ];
  for (const ua of bots) assert.equal(isBotUserAgent(ua), true, ua);

  const humans = [
    HUMAN_UA,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0",
  ];
  for (const ua of humans) assert.equal(isBotUserAgent(ua), false, ua);
  assert.equal(isBotUserAgent(undefined), false);
});

test("POST /api/analytics/events descarta evento de robô (202, nada gravado)", async () => {
  let created = 0;
  stub(prisma.analyticsEvent, "create", async () => {
    created++;
    return defaultEvent;
  });

  const response = await app.inject({
    method: "POST",
    url: "/api/analytics/events",
    headers: { "user-agent": "vercel-screenshot/1.0" },
    payload: { eventName: "page_view", pagePath: "/trilhas" },
  });

  assert.equal(response.statusCode, 202);
  assert.equal(response.json().success, true);
  assert.equal(created, 0);
});

test("POST /api/analytics/events grava evento de navegador comum (201) sem exigir token", async () => {
  let created = 0;
  stub(prisma.analyticsEvent, "create", async () => {
    created++;
    return defaultEvent;
  });

  const response = await app.inject({
    method: "POST",
    url: "/api/analytics/events",
    headers: { "user-agent": HUMAN_UA },
    payload: { eventName: "page_view", pagePath: "/trilhas" },
  });

  assert.equal(response.statusCode, 201);
  assert.equal(response.json().data.id, defaultEvent.id);
  assert.equal(created, 1);
});
