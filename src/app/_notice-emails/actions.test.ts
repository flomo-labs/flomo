import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  roles: vi.fn(),
  features: vi.fn(),
  deliver: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("../_auth/session", () => ({ getCurrentUser: mocks.user }));
vi.mock("../_early-access/admin", () => ({ loadRoles: mocks.roles }));
vi.mock("./delivery", () => ({ deliverNotice: mocks.deliver }));
vi.mock("@/infra/db/client", () => ({ withUser: mocks.features }));

import { sendNoticeEmailBatch, sendNoticeEmailTest } from "./actions";

const ID = "11111111-1111-4111-8111-111111111111";
const notice = { noticeId: "atividade-amigos" };
const released = (state: string) => ({
  ok: true,
  value: { features: [{ key: "atividade-amigos", state }] },
});

describe("envio do aviso pelo admin", () => {
  beforeEach(() => {
    vi.stubEnv("EMAIL_UNSUBSCRIBE_SECRET", "s");
    mocks.user.mockResolvedValue({ id: ID, claims: {} });
    mocks.roles.mockResolvedValue(["admin"]);
    mocks.features.mockResolvedValue(released("all"));
    mocks.deliver
      .mockReset()
      .mockResolvedValue({ sent: 1, failed: 0, remaining: 0 });
  });

  it("recusa quem não é admin", async () => {
    mocks.roles.mockResolvedValue(["moderator"]);
    const result = await sendNoticeEmailBatch(notice);
    expect(result).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(mocks.deliver).not.toHaveBeenCalled();
  });

  it("não envia a todos antes da liberação", async () => {
    mocks.features.mockResolvedValue(released("early_access"));
    const result = await sendNoticeEmailBatch(notice);
    expect(result).toMatchObject({
      ok: false,
      error: { code: "NOT_RELEASED" },
    });
    expect(mocks.deliver).not.toHaveBeenCalled();
  });

  it("o teste vai só para quem pediu", async () => {
    mocks.features.mockResolvedValue(released("off"));
    const result = await sendNoticeEmailTest(notice);
    expect(result.ok).toBe(true);
    expect(mocks.deliver.mock.calls[0][0].audience.onlyUserId).toBe(ID);
  });

  it("envia a todos depois da liberação", async () => {
    const result = await sendNoticeEmailBatch(notice);
    expect(result.ok).toBe(true);
    expect(mocks.deliver.mock.calls[0][0].audience.onlyUserId).toBeUndefined();
  });
});
