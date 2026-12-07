// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EpisodeStatusRow } from "./episode-status-row";

afterEach(cleanup);

describe("EpisodeStatusRow (#561)", () => {
  it("visto: mostra a data em verde ao lado da ação", () => {
    render(
      <EpisodeStatusRow
        watched
        statusLabel="Visto"
        dateLabel="Visto em 12/03/2026"
        action={<button>Desmarcar</button>}
      />,
    );
    expect(screen.getByText("Visto em 12/03/2026").className).toContain(
      "text-success-text",
    );
    expect(screen.getByRole("button", { name: "Desmarcar" })).toBeTruthy();
  });

  it("não visto: só o texto suave", () => {
    render(
      <EpisodeStatusRow
        watched={false}
        statusLabel="Ainda não visto"
        action={<button>Marcar</button>}
      />,
    );
    expect(screen.getByText("Ainda não visto").className).toContain(
      "text-muted-foreground",
    );
  });
});
