import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiGet = vi.fn();
const apiDelete = vi.fn();
vi.mock("@/lib/api-client", () => ({ apiGet, apiDelete }));

const { countEventsBefore, deleteEventsBefore } = await import("./actions");

const TOKEN = "token-de-teste-1234";
const BEFORE = "2026-12-01T00:00:00-03:00";

describe("ações da página de métricas", () => {
  const originalToken = process.env.ADMIN_ACCESS_TOKEN;

  beforeEach(() => {
    process.env.ADMIN_ACCESS_TOKEN = TOKEN;
    apiGet.mockResolvedValue({ success: true, data: { count: 5 } });
    apiDelete.mockResolvedValue({ success: true, data: { count: 5 } });
  });

  afterEach(() => {
    process.env.ADMIN_ACCESS_TOKEN = originalToken;
    vi.clearAllMocks();
  });

  it.each([
    ["contar", countEventsBefore],
    ["apagar", deleteEventsBefore],
  ])("%s: recusa token errado sem chamar a API", async (_, action) => {
    expect(await action("errado", BEFORE)).toEqual({ ok: false, message: "Acesso negado." });
    expect(await action("", BEFORE)).toEqual({ ok: false, message: "Acesso negado." });
    expect(apiGet).not.toHaveBeenCalled();
    expect(apiDelete).not.toHaveBeenCalled();
  });

  it("recusa data inválida", async () => {
    expect(await deleteEventsBefore(TOKEN, "não é data")).toEqual({
      ok: false,
      message: "Data inválida.",
    });
    expect(apiDelete).not.toHaveBeenCalled();
  });

  it("apaga com o token do servidor e a data em UTC", async () => {
    expect(await deleteEventsBefore(TOKEN, BEFORE)).toEqual({ ok: true, count: 5 });
    expect(apiDelete).toHaveBeenCalledWith(
      "/api/analytics?before=2026-12-01T03%3A00%3A00.000Z",
      expect.objectContaining({ headers: { "x-admin-token": TOKEN } }),
    );
  });
});
