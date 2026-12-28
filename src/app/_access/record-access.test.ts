import { beforeEach, describe, expect, it, vi } from "vitest";

const withUser = vi.hoisted(() => vi.fn());
vi.mock("@/infra/db/client", () => ({ withUser }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

const { recordAccess, requestIp } = await import("./record-access");

const headers = (ip: string) => new Headers({ "x-real-ip": ip });
const now = new Date("2026-12-28T10:00:00Z");

beforeEach(() => withUser.mockReset());

describe("registro de acesso", () => {
  it("lê o IP da Vercel e ignora o que não é IP", () => {
    expect(requestIp(headers("203.0.113.9"))).toBe("203.0.113.9");
    expect(requestIp(new Headers({ "x-forwarded-for": "::1, 10.0.0.1" }))).toBe(
      "::1",
    );
    expect(requestIp(headers("desconhecido"))).toBeNull();
  });

  it("vai ao banco uma vez por pessoa, IP e hora", async () => {
    await recordAccess({ sub: "a" }, headers("203.0.113.1"), now);
    await recordAccess({ sub: "a" }, headers("203.0.113.1"), now);
    await recordAccess({ sub: "a" }, headers("203.0.113.2"), now);
    expect(withUser).toHaveBeenCalledTimes(2);
  });

  it("tenta de novo depois de uma falha", async () => {
    withUser.mockRejectedValueOnce(new Error("sem banco"));
    await recordAccess({ sub: "b" }, headers("203.0.113.1"), now);
    await recordAccess({ sub: "b" }, headers("203.0.113.1"), now);
    expect(withUser).toHaveBeenCalledTimes(2);
  });
});
