import { describe, expect, it } from "vitest";
import { applySanction, liftSanction, loadSanctionHistory } from "./sanctions";
import type {
  ApplySanctionOutcome,
  LiftSanctionOutcome,
  ModerationDeps,
} from "./ports";

const USER = "11111111-1111-4111-8111-111111111111";
const REPORT = "22222222-2222-4222-8222-222222222222";

function deps(
  apply: ApplySanctionOutcome = "ok",
  lift: LiftSanctionOutcome = "ok",
) {
  const applied: unknown[] = [];
  const d = {
    moderation: {
      async applySanction(input: unknown) {
        applied.push(input);
        return apply;
      },
      async liftSanction() {
        return lift;
      },
      async sanctionHistory() {
        return apply === "forbidden" ? ("forbidden" as const) : [];
      },
    },
  } as unknown as ModerationDeps;
  return { d, applied };
}

describe("applySanction", () => {
  it("valida o prazo antes de chamar o banco", async () => {
    const { d, applied } = deps();
    for (const input of [
      null,
      { userId: "x", kind: "warn", reason: "a" },
      { userId: USER, kind: "suspend", reason: "a" },
      { userId: USER, kind: "suspend", days: 3, reason: "a" },
      { userId: USER, kind: "warn", days: 7, reason: "a" },
      { userId: USER, kind: "ban", days: 30, reason: "a" },
      { userId: USER, kind: "ban", reason: "   " },
      { userId: USER, kind: "ban", reason: "a".repeat(501) },
      { userId: USER, kind: "kick", reason: "a" },
    ]) {
      expect(await applySanction(d, input)).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT" },
      });
    }
    expect(applied).toHaveLength(0);
  });

  it("passa a sanção ao banco, com prazo e denúncia opcionais", async () => {
    const { d, applied } = deps();
    expect(
      await applySanction(d, {
        userId: USER,
        kind: "suspend",
        days: 7,
        reportId: REPORT,
        reason: "  Reincidência  ",
      }),
    ).toMatchObject({ ok: true });
    expect(
      await applySanction(d, { userId: USER, kind: "warn", reason: "Aviso" }),
    ).toMatchObject({ ok: true });
    expect(applied).toEqual([
      {
        userId: USER,
        kind: "suspend",
        days: 7,
        reason: "Reincidência",
        reportId: REPORT,
      },
      {
        userId: USER,
        kind: "warn",
        days: null,
        reason: "Aviso",
        reportId: null,
      },
    ]);
  });

  it.each([
    ["forbidden", "FORBIDDEN"],
    ["self", "CANNOT_MODERATE_SELF"],
    ["protected", "PROTECTED_TARGET"],
    ["ban_requires_admin", "BAN_REQUIRES_ADMIN"],
    ["not_found", "NOT_FOUND"],
    ["already_banned", "ALREADY_BANNED"],
    ["report_not_found", "REPORT_NOT_FOUND"],
    ["already_handled", "ALREADY_HANDLED"],
    ["report_mismatch", "REPORT_MISMATCH"],
  ] as const)("traduz %s", async (outcome, code) => {
    const { d } = deps(outcome);
    expect(
      await applySanction(d, { userId: USER, kind: "warn", reason: "a" }),
    ).toMatchObject({ ok: false, error: { code } });
  });
});

describe("liftSanction", () => {
  it("exige motivo e traduz as recusas", async () => {
    expect(
      await liftSanction(deps().d, { sanctionId: USER, reason: " " }),
    ).toMatchObject({ error: { code: "INVALID_INPUT" } });
    expect(
      await liftSanction(deps("ok", "already_lifted").d, {
        sanctionId: USER,
        reason: "Engano",
      }),
    ).toMatchObject({ error: { code: "ALREADY_LIFTED" } });
    expect(
      await liftSanction(deps("ok", "ban_requires_admin").d, {
        sanctionId: USER,
        reason: "Engano",
      }),
    ).toMatchObject({ error: { code: "BAN_REQUIRES_ADMIN" } });
    expect(
      await liftSanction(deps().d, { sanctionId: USER, reason: "Engano" }),
    ).toMatchObject({ ok: true });
  });
});

describe("loadSanctionHistory", () => {
  it("recusa id inválido e devolve FORBIDDEN sem permissão", async () => {
    expect(await loadSanctionHistory(deps().d, "x")).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
    expect(await loadSanctionHistory(deps("forbidden").d, USER)).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(await loadSanctionHistory(deps().d, USER)).toMatchObject({
      ok: true,
    });
  });
});
