import { describe, expect, it } from "vitest";
import { serviceState } from "./service-state";

const at = new Date("2026-12-05T12:00:00Z");
const batch = (
  id: string,
  status: "applying" | "applied" | "undone" | "failed",
  source: "tvtime" | "letterboxd" = "tvtime",
) => ({ id, status, source, createdAt: at });
const none = new Set<string>();

describe("serviceState", () => {
  it("sem lote do serviço, nunca importado", () => {
    const other = [batch("a", "applied", "letterboxd")];
    expect(serviceState("tvtime", other, none, null)).toEqual({
      kind: "never",
    });
  });

  it("envio na fila vence o resto", () => {
    expect(serviceState("tvtime", [], none, "tvtime")).toEqual({
      kind: "running",
    });
  });

  it("lote terminado mostra a data, e com pendência pede revisão", () => {
    const batches = [batch("b", "applied"), batch("a", "applied")];
    expect(serviceState("tvtime", batches, none, null)).toEqual({
      kind: "imported",
      at,
    });
    expect(serviceState("tvtime", batches, new Set(["a"]), null)).toEqual({
      kind: "pending",
    });
  });

  it("lote parado no meio aparece como interrompido", () => {
    for (const status of ["applying", "failed"] as const) {
      expect(serviceState("tvtime", [batch("a", status)], none, null)).toEqual({
        kind: "interrupted",
      });
    }
  });

  it("desfeito só conta sem outro lote, e a pendência dele não vale", () => {
    expect(
      serviceState("tvtime", [batch("a", "undone")], new Set(["a"]), null),
    ).toEqual({ kind: "undone" });
    const batches = [batch("b", "undone"), batch("a", "applied")];
    expect(serviceState("tvtime", batches, new Set(["b"]), null)).toEqual({
      kind: "imported",
      at,
    });
  });
});
