import { describe, expect, it } from "vitest";
import {
  actOnReport,
  loadOpenContests,
  loadReportQueue,
  reviewContest,
  submitContest,
} from "./moderation";
import type {
  ActOnReportOutcome,
  ContestReviewOutcome,
  ContestSubmitOutcome,
  ModerationDeps,
} from "./ports";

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
      async listMyNotices() {
        return [];
      },
      async noticeSummary() {
        return { total: 0, unseen: 0 };
      },
      async markNoticesSeen() {},
      async submitContest() {
        return "ok";
      },
      async listOpenContests() {
        return outcome === "forbidden" ? "forbidden" : [];
      },
      async reviewContest() {
        return "ok";
      },
      async applySanction() {
        return "ok";
      },
      async liftSanction() {
        return "ok";
      },
      async sanctionHistory() {
        return [];
      },
      async myRestriction() {
        return null;
      },
      async findSanctionAccount() {
        return null;
      },
      async listRestrictedAccounts() {
        return [];
      },
      async listMySanctionNotices() {
        return [];
      },
      async listOpenSanctionContests() {
        return [];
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

const ID = "22222222-2222-4222-8222-222222222222";

function contestDeps(
  submit: ContestSubmitOutcome,
  review: ContestReviewOutcome = "ok",
) {
  const calls: unknown[][] = [];
  const base = deps().d.moderation;
  const d: ModerationDeps = {
    moderation: {
      ...base,
      async submitContest(...args) {
        calls.push(args);
        return submit;
      },
      async reviewContest(...args) {
        calls.push(args);
        return review;
      },
    },
  };
  return { d, calls };
}

describe("submitContest", () => {
  it("valida a mensagem antes de chamar o banco e limpa os espaços", async () => {
    const { d, calls } = contestDeps("ok");
    for (const input of [
      null,
      { actionId: "x", message: "a" },
      { actionId: ID, message: "   " },
      { actionId: ID, message: "a".repeat(501) },
    ]) {
      expect(await submitContest(d, input)).toMatchObject({
        error: { code: "INVALID_INPUT" },
      });
    }
    expect(calls).toHaveLength(0);
    expect(
      await submitContest(d, { actionId: ID, message: " Foi engano " }),
    ).toEqual({ ok: true, value: {} });
    expect(calls).toEqual([[ID, "Foi engano"]]);
  });

  it("traduz contestação repetida e aviso inexistente", async () => {
    const input = { actionId: ID, message: "oi" };
    expect(
      await submitContest(contestDeps("already_contested").d, input),
    ).toMatchObject({ error: { code: "ALREADY_CONTESTED" } });
    expect(
      await submitContest(contestDeps("not_found").d, input),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});

describe("reviewContest", () => {
  it("valida decisão e motivo antes de chamar o banco", async () => {
    const { d, calls } = contestDeps("ok");
    for (const input of [
      { contestId: ID, decision: "talvez", reason: "a" },
      { contestId: ID, decision: "reverse", reason: " " },
      { contestId: "x", decision: "uphold", reason: "a" },
    ]) {
      expect(await reviewContest(d, input)).toMatchObject({
        error: { code: "INVALID_INPUT" },
      });
    }
    expect(calls).toHaveLength(0);
  });

  it.each([
    ["forbidden", "FORBIDDEN"],
    ["not_found", "NOT_FOUND"],
    ["already_reviewed", "ALREADY_REVIEWED"],
    ["same_actor", "SAME_ACTOR"],
    ["self", "CANNOT_MODERATE_SELF"],
    ["protected", "PROTECTED_TARGET"],
  ] as const)("traduz %s", async (outcome, code) => {
    const { d } = contestDeps("ok", outcome);
    expect(
      await reviewContest(d, {
        contestId: ID,
        decision: "reverse",
        reason: "motivo",
      }),
    ).toMatchObject({ ok: false, error: { code } });
  });
});

describe("loadOpenContests", () => {
  it("recusa limite inválido e sem permissão", async () => {
    expect(await loadOpenContests(deps().d, 101)).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
    expect(await loadOpenContests(deps("forbidden").d)).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
  });
});
