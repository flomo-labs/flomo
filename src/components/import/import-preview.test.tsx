// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Preview } from "@/lib/import/runner";
import { ImportPreview } from "./import-preview";

afterEach(cleanup);

const preview = (rewatchesAdded: number): Preview => ({
  imported: 1,
  merged: 2,
  ignored: 0,
  unmatched: 0,
  conflicts: {
    episodesAlreadyWatched: 0,
    moviesAlreadyWatched: 0,
    titlesAlreadyInLibrary: 0,
    ratingsKept: 0,
    statesKept: 0,
    datesFilled: 0,
    ratingsFilled: 0,
    seriesPromoted: 0,
    rewatchesAdded,
  },
});

const show = (rewatchesAdded: number) =>
  render(
    <ImportPreview
      preview={preview(rewatchesAdded)}
      formatLabel="Bingers"
      actions={null}
    />,
  );

describe("ImportPreview: vezes reassistidas (#1003)", () => {
  it("mostra quantas repetições entram", () => {
    show(7);
    const term = screen.getByText("Vezes reassistidas");
    expect(term.closest("dl > div")?.textContent).toContain("7");
    expect(screen.getByText("Nada seu é trocado nem removido.")).toBeTruthy();
  });

  it("sem repetições, a linha não aparece", () => {
    show(0);
    expect(screen.queryByText("Vezes reassistidas")).toBeNull();
    expect(
      screen.getByText("Ficam como estão: nada seu é trocado nem removido."),
    ).toBeTruthy();
  });
});
