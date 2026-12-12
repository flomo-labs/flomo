import { describe, expect, it } from "vitest";
import { submitReport } from "./report";
import { createFakeReports } from "./test-fakes";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const COMMENT = "33333333-3333-4333-8333-333333333333";
const user = { id: ME };
const valid = { targetType: "comment", targetId: COMMENT, reason: "spam" };

describe("denunciar", () => {
  it("grava a denúncia de comentário e de perfil", async () => {
    const { deps, rows } = createFakeReports({ visible: () => true });
    expect(await submitReport(deps, user, valid)).toMatchObject({ ok: true });
    expect(
      await submitReport(deps, user, {
        targetType: "profile",
        targetId: OTHER,
        reason: "harassment",
        details: "  insultos no perfil ",
      }),
    ).toMatchObject({ ok: true });
    expect(rows).toHaveLength(2);
    expect(rows[1]?.details).toBe("insultos no perfil");
  });

  it("recusa motivo fora da lista, alvo inválido e texto longo", async () => {
    const { deps, rows } = createFakeReports({ visible: () => true });
    for (const bad of [
      { ...valid, reason: "chato" },
      { ...valid, targetType: "list" },
      { ...valid, targetId: "x" },
      { ...valid, details: "a".repeat(501) },
      null,
    ]) {
      expect(await submitReport(deps, user, bad)).toMatchObject({
        error: { code: "INVALID_INPUT" },
      });
    }
    expect(rows).toHaveLength(0);
  });

  it("texto só com espaços vale como ausente", async () => {
    const { deps, rows } = createFakeReports({ visible: () => true });
    await submitReport(deps, user, { ...valid, details: "   " });
    expect(rows[0]?.details).toBeUndefined();
  });

  it("não deixa denunciar o próprio perfil", async () => {
    const { deps } = createFakeReports({ visible: () => true });
    expect(
      await submitReport(deps, user, {
        targetType: "profile",
        targetId: ME,
        reason: "spam",
      }),
    ).toMatchObject({ error: { code: "CANNOT_REPORT_SELF" } });
  });

  it("alvo invisível dá a resposta de não encontrado", async () => {
    const { deps } = createFakeReports({ visible: () => false });
    expect(await submitReport(deps, user, valid)).toMatchObject({
      error: { code: "TARGET_NOT_FOUND" },
    });
  });

  it("repetir a denúncia não é erro nem gasta limite", async () => {
    const { deps, rows } = createFakeReports({
      visible: () => true,
      maxReports: 1,
    });
    await submitReport(deps, user, valid);
    expect(await submitReport(deps, user, valid)).toMatchObject({ ok: true });
    expect(rows).toHaveLength(1);
  });

  it("acima do limite recusa com RATE_LIMITED", async () => {
    const { deps } = createFakeReports({ visible: () => true, maxReports: 1 });
    await submitReport(deps, user, valid);
    expect(
      await submitReport(deps, user, { ...valid, targetId: OTHER }),
    ).toMatchObject({ error: { code: "RATE_LIMITED" } });
  });

  it("sem limite configurado recusa", async () => {
    const { deps } = createFakeReports({
      visible: () => true,
      limitConfigured: false,
    });
    expect(await submitReport(deps, user, valid)).toMatchObject({
      error: { code: "REPORT_LIMITS_NOT_CONFIGURED" },
    });
  });
});
