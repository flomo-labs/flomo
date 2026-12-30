import { describe, expect, it, vi } from "vitest";
import { getFeedbackReport, recordUsage, submitFeedback } from "./feedback";
import type { FeedbackDeps } from "./feedback-ports";
import { createFakeEarlyAccess } from "./test-fakes";

const user = { id: "u1" };
const input = { featureKey: "importacao", kind: "card", rating: 4 };

function setup({ enabled = true, admin = false } = {}) {
  const { deps, state } = createFakeEarlyAccess({
    currentUserId: user.id,
    admins: admin ? [user.id] : [],
  });
  state.features.set("importacao", {
    key: "importacao",
    name: "Importação",
    description: null,
    state: enabled ? "all" : "off",
  });
  const feedback = {
    featuresInTest: vi.fn(async () =>
      enabled ? [{ key: "importacao", name: "Importação" }] : [],
    ),
    add: vi.fn(async () => "ok" as const),
    hasAnswer: vi.fn(async () => false),
    addEvent: vi.fn(async () => {}),
    summary: vi.fn(),
    list: vi.fn(async () => []),
  };
  return { deps: { ...deps, feedback } as FeedbackDeps, feedback };
}

describe("feedback do acesso antecipado", () => {
  it("grava a resposta de quem tem a funcionalidade", async () => {
    const { deps, feedback } = setup();
    expect((await submitFeedback(deps, user, input)).ok).toBe(true);
    expect(feedback.add).toHaveBeenCalledWith(user.id, input);
  });

  it("avisa que o cartão já foi respondido", async () => {
    const { deps, feedback } = setup();
    feedback.add.mockResolvedValue("already_answered" as never);
    const result = await submitFeedback(deps, user, input);
    expect(result.ok ? null : result.error.code).toBe("ALREADY_ANSWERED");
  });

  it("sem a funcionalidade, não grava resposta nem sinal", async () => {
    const { deps, feedback } = setup({ enabled: false });
    const result = await submitFeedback(deps, user, input);
    expect(result.ok ? null : result.error.code).toBe("NOT_ENABLED");
    await recordUsage(deps, user, "importacao", "activated");
    expect(feedback.add).not.toHaveBeenCalled();
    expect(feedback.addEvent).not.toHaveBeenCalled();
  });

  it("liberada para todos, não grava sinal de uso", async () => {
    const { deps, feedback } = setup();
    feedback.featuresInTest.mockResolvedValue([]);
    await recordUsage(deps, user, "importacao", "activated");
    expect(feedback.addEvent).not.toHaveBeenCalled();
  });

  it("ignora evento desconhecido", async () => {
    const { deps, feedback } = setup();
    await recordUsage(deps, user, "importacao", "outro");
    expect(feedback.addEvent).not.toHaveBeenCalled();
  });

  it("o relatório é só de quem administra", async () => {
    const { deps, feedback } = setup();
    const result = await getFeedbackReport(deps, "importacao");
    expect(result.ok ? null : result.error.code).toBe("FORBIDDEN");
    expect(feedback.list).not.toHaveBeenCalled();
    expect(
      (await getFeedbackReport(setup({ admin: true }).deps, "importacao")).ok,
    ).toBe(true);
  });
});
