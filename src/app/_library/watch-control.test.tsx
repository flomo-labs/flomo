// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WatchControl, type WatchControlLabels } from "./watch-control";

vi.mock("./actions", () => ({
  changeWatchDate: vi.fn(),
  markEpisode: vi.fn(),
  markMovie: vi.fn(),
  recordEpisodeAgain: vi.fn(),
  recordMovieAgain: vi.fn(),
  removeWatchRecord: vi.fn(),
  unmarkEpisode: vi.fn(),
  unmarkMovie: vi.fn(),
}));

afterEach(cleanup);

const labels = new Proxy({} as WatchControlLabels, {
  get: (_t, key: string) =>
    ({
      markWatched: "Marcar como assistido",
      watched: "Assistido",
      unmark: "Desmarcar",
    })[key] ?? key,
});

const base = {
  kind: "episode" as const,
  targetId: "ep-1",
  today: "2026-12-08",
  labels,
  layout: "page" as const,
};

describe("WatchControl no layout de página (#561)", () => {
  it("não visto: botão grande de marcar com texto", () => {
    render(<WatchControl {...base} />);
    const button = screen.getByRole("button", {
      name: "Marcar como assistido",
    });
    expect(button.className).toContain("h-14");
    expect(button.className).toContain("w-full");
    expect(button.textContent).toContain("Marcar como assistido");
  });

  it("visto: selo verde com a data, sem botão Desmarcar solto", () => {
    render(
      <WatchControl
        {...base}
        watched={{ eventId: "e1", dateLabel: "08/12/2026", records: [] }}
      />,
    );
    const badge = screen.getByText("Assistido · 08/12/2026").closest("button");
    expect(badge?.className).toContain("text-success-text");
    expect(badge?.className).toContain("bg-success/12");
    expect(screen.queryAllByRole("button", { name: "Desmarcar" })).toHaveLength(
      0,
    );
  });

  it("clicar no selo abre as opções de trocar a data, ver de novo e desmarcar", async () => {
    render(
      <WatchControl
        {...base}
        watched={{ eventId: "e1", dateLabel: "08/12/2026", records: [] }}
      />,
    );
    await userEvent.click(screen.getByText("Assistido · 08/12/2026"));
    expect(
      await screen.findByRole("button", { name: "changeDate" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "historyOption" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "watchAgain" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Desmarcar" })).toBeTruthy();
  });

  it("filme: o mesmo controle grande e Desmarcar pede confirmação com o aviso", async () => {
    render(
      <WatchControl
        {...base}
        kind="movie"
        targetId="t1"
        labels={
          new Proxy(labels, {
            get: (t, key: string) =>
              key === "unmarkConfirm" ? "AVISO" : t[key as keyof typeof t],
          })
        }
        watched={{ eventId: "e1", dateLabel: "08/12/2026", records: [] }}
      />,
    );
    await userEvent.click(screen.getByText("Assistido · 08/12/2026"));
    await userEvent.click(
      await screen.findByRole("button", { name: "Desmarcar" }),
    );
    expect(await screen.findByText("AVISO")).toBeTruthy();
  });
});

describe("contagem de vezes assistido (#1003)", () => {
  const counted = new Proxy(labels, {
    get: (t, key: string) =>
      ({
        watchedTimes: "Assistido {count}×",
        watchedTimesSpoken: "Assistido {count} vezes",
      })[key] ?? t[key as keyof typeof t],
  });
  const watched = (times: number) => ({
    eventId: "e1",
    dateLabel: "08/12/2026",
    records: Array.from({ length: times }, (_, i) => ({
      eventId: `e${i + 1}`,
      dateLabel: "08/12/2026",
    })),
  });

  it.each(["page", "row"] as const)(
    "a partir de 2, mostra a contagem e lê por extenso (%s)",
    (layout) => {
      render(
        <WatchControl
          {...base}
          layout={layout}
          labels={counted}
          watched={watched(3)}
        />,
      );
      const button = screen.getByRole("button", {
        name: "Assistido 3 vezes · 08/12/2026",
      });
      // Na linha do episódio o check já diz que foi visto: fica só a data.
      expect(button.textContent).toBe(
        layout === "row" ? "3× · 08/12/2026" : "Assistido 3× · 08/12/2026",
      );
    },
  );

  it("vista uma vez na linha, mostra só a data e lê com Assistido", () => {
    render(
      <WatchControl
        {...base}
        layout="row"
        labels={counted}
        watched={watched(1)}
      />,
    );
    const button = screen.getByRole("button", {
      name: "Assistido · 08/12/2026",
    });
    expect(button.textContent).toBe("08/12/2026");
  });
});
