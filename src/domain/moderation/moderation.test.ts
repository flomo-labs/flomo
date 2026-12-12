import { describe, expect, it } from "vitest";
import { actOnReport, loadReportQueue } from "./moderation";
import type { ActOnReportOutcome, ModerationDeps } from "./ports";

const REPORT_ID = "11111111-1111-4111-8111-111111111111";

function deps(outcome: ActOnReportOutcome = "ok") {
  const calls: unknown[][] = [];
  const d: ModerationDeps = {
    moderation: {
      async act(...args) {
        calls.push(args);
        return outcome;
      },
      async listOpenReports() {
        return outcome === "forbidden" ? "forbidden" : [];
      },
    },
  };
  return { d, calls };
}

describe("actOnReport", () => {
  it("valida a entrada antes de chamar o banco e limpa o motivo", async () => {
    const { d, calls } = deps();
    for (const input of [
      null,
      { reportId: "x", action: "hide", reason: "a" },
      { reportId: REPORT_ID, action: "ban", reason: "a" },
      { reportId: REPORT_ID, action: "hide", reason: "   " },
      { reportId: REPORT_ID, action: "hide", reason: "a".repeat(501) },
    ]) {
      expect(await actOnReport(d, input)).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT" },
      });
    }
    expect(calls).toHaveLength(0);
    expect(
      await actOnReport(d, {
        reportId: REPORT_ID,
        action: "hide",
        reason: "  spam  ",
      }),
    ).toEqual({ ok: true, value: {} });
    expect(calls).toEqual([[REPORT_ID, "hide", "spam"]]);
  });

  it.each([
    ["forbidden", "FORBIDDEN"],
    ["not_found", "NOT_FOUND"],
    ["already_handled", "ALREADY_HANDLED"],
    ["self", "CANNOT_MODERATE_SELF"],
    ["protected", "PROTECTED_TARGET"],
    ["not_applicable", "NOT_APPLICABLE"],
    ["target_gone", "TARGET_GONE"],
    ["conflict", "CONFLICT"],
  ] as const)("traduz %s para %s", async (outcome, code) => {
    const result = await actOnReport(deps(outcome).d, {
      reportId: REPORT_ID,
      action: "remove",
      reason: "motivo",
    });
    expect(result).toMatchObject({ ok: false, error: { code } });
  });
});

describe("loadReportQueue", () => {
  it("recusa limite inválido e sem permissão", async () => {
    expect(await loadReportQueue(deps().d, 0)).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
    expect(await loadReportQueue(deps("forbidden").d)).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(await loadReportQueue(deps().d)).toEqual({
      ok: true,
      value: { reports: [] },
    });
  });
});
