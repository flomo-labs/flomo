import { describe, expect, it } from "vitest";
import {
  importApplyInputSchema,
  importEntrySchema,
  importPreviewInputSchema,
} from "./import";

// Amostras sintéticas. O primeiro `parse` monta o schema inteiro: com um
// discriminante repetido (`status: "matched"` em três variantes) o zod lança
// "Duplicate discriminator value" e a ação do servidor devolvia 500.
const movie = {
  kind: "movie" as const,
  imdb: null,
  tvdb: null,
  title: "Filme A",
  year: 2010,
  releaseYear: 2010,
  watched: true,
  watchlist: false,
  watchedAt: null,
  precision: "unknown" as const,
  halfStars: null,
};
const ref = { mediaType: "movie" as const, externalId: "603" };

describe("contrato do casamento da importação", () => {
  it("aceita casado e sem correspondência", () => {
    expect(
      importEntrySchema.safeParse({
        item: movie,
        match: { status: "matched", kind: "movie", ref },
      }).success,
    ).toBe(true);
    expect(
      importEntrySchema.safeParse({
        item: movie,
        match: {
          status: "unmatched",
          kind: "movie",
          reason: "ambiguous",
          candidates: [{ ref, title: "Filme A", releaseDate: "2010-01-01" }],
          preselected: ref,
        },
      }).success,
    ).toBe(true);
  });

  it("guarda pôster e título original do candidato e recusa pôster inválido", () => {
    const entry = (posterPath: string) => ({
      item: movie,
      match: {
        status: "unmatched",
        kind: "movie",
        reason: "ambiguous",
        candidates: [
          {
            ref,
            title: "A Chegada",
            originalTitle: "Arrival",
            posterPath,
            releaseDate: "2016-11-10",
          },
        ],
        preselected: null,
      },
    });
    const ok = importEntrySchema.parse(entry("/abc123.jpg"));
    expect(JSON.stringify(ok)).toContain("Arrival");
    expect(JSON.stringify(ok)).toContain("/abc123.jpg");
    expect(importEntrySchema.safeParse(entry("https://x/y.jpg")).success).toBe(
      false,
    );
  });

  it("recusa casamento com tipo inconsistente e passa nas entradas das ações", () => {
    const bad = importEntrySchema.safeParse({
      item: movie,
      match: { status: "matched", kind: "movie" },
    });
    expect(bad.success).toBe(false);
    const entries = [
      { item: movie, match: { status: "matched", kind: "movie", ref } },
    ];
    expect(importPreviewInputSchema.safeParse({ entries }).success).toBe(true);
    expect(
      importApplyInputSchema.safeParse({
        batchId: null,
        source: "letterboxd",
        fileFormat: "letterboxd",
        entries,
      }).success,
    ).toBe(true);
  });
});
