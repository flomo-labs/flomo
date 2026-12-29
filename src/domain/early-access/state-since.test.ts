import { describe, expect, it } from "vitest";
import type { FeatureState } from "@/contracts/early-access";
import { stateSince } from "./state-since";

const change = (from: FeatureState, to: FeatureState, day: number) => ({
  key: "nova",
  from,
  to,
  at: new Date(Date.UTC(2026, 11, day)),
});
const day = (n: number) => new Date(Date.UTC(2026, 11, n));

describe("stateSince", () => {
  it("passagem curta por para todos não zera o acesso antecipado", () => {
    const changes = [
      change("off", "early_access", 10),
      change("early_access", "all", 22),
      change("all", "early_access", 22),
    ];
    expect(stateSince("early_access", changes)).toEqual(day(10));
  });

  it("desligar recomeça a contagem", () => {
    const changes = [
      change("off", "early_access", 1),
      change("early_access", "off", 3),
      change("off", "early_access", 8),
    ];
    expect(stateSince("early_access", changes)).toEqual(day(8));
  });

  it("para todos vale a última liberação", () => {
    const changes = [
      change("off", "all", 2),
      change("all", "early_access", 4),
      change("early_access", "all", 9),
    ];
    expect(stateSince("all", changes)).toEqual(day(9));
  });

  it("desligada ou sem registro não tem data", () => {
    expect(stateSince("off", [change("all", "off", 5)])).toBeNull();
    expect(stateSince("early_access", [])).toBeNull();
  });
});
