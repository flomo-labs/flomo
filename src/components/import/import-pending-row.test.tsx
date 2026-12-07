// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImportPendingRow as PendingData } from "@/domain/import/ports";
import { ImportPendingRow } from "./import-pending-row";

const cand = (
  id: string,
  title: string,
  date: string | null = "2010-05-01",
) => ({
  ref: { mediaType: "movie" as const, externalId: id },
  title,
  releaseDate: date,
});

const pending = (over: Partial<PendingData> = {}): PendingData => ({
  id: "p1",
  batchId: "b1",
  kind: "movie",
  rawTitle: "Filme A",
  year: 2010,
  seasonNumber: null,
  episodeNumber: null,
  reason: "ambiguous",
  resolution: "pending",
  watchedAt: null,
  watchedAtPrecision: null,
  ratingHalfStars: null,
  watched: true,
  watchlist: false,
  seriesState: null,
  candidates: [
    cand("1", "Filme A"),
    cand("2", "Filme A (refilmagem)", "2020-01-01"),
  ],
  preselected: { mediaType: "movie", externalId: "2" },
  ...over,
});

afterEach(cleanup);

describe("ImportPendingRow", () => {
  it("vem com o candidato pré-selecionado e confirma o escolhido", async () => {
    const onConfirm = vi.fn();
    render(
      <ul>
        <ImportPendingRow
          pending={pending()}
          busy={false}
          onConfirm={onConfirm}
          onIgnore={() => {}}
          onSearch={async () => null}
        />
      </ul>,
    );
    await userEvent.click(
      screen.getByRole("radio", { name: /Filme A \(2010\)/ }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(onConfirm).toHaveBeenCalledWith(
      {
        mediaType: "movie",
        externalId: "1",
      },
      false,
    );
  });

  it("busca outro título, mostra o resultado junto dos candidatos e confirma como 'outro'", async () => {
    const onConfirm = vi.fn();
    const onSearch = vi
      .fn()
      .mockResolvedValue([cand("9", "Outro Nome", "2011-01-01")]);
    render(
      <ul>
        <ImportPendingRow
          pending={pending()}
          busy={false}
          onConfirm={onConfirm}
          onIgnore={() => {}}
          onSearch={onSearch}
        />
      </ul>,
    );
    await userEvent.click(
      screen.getByRole("button", { name: /buscar outro título/ }),
    );
    await userEvent.type(
      screen.getByLabelText("Buscar outro título no catálogo"),
      "outro{Enter}",
    );
    expect(onSearch).toHaveBeenCalledWith("outro");
    await userEvent.click(
      await screen.findByRole("radio", { name: /Outro Nome \(2011\)/ }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(onConfirm).toHaveBeenCalledWith(
      { mediaType: "movie", externalId: "9" },
      true,
    );
  });

  it("mostra o título original quando difere do traduzido, e pôster quando há", () => {
    render(
      <ul>
        <ImportPendingRow
          pending={pending({
            candidates: [
              {
                ref: { mediaType: "movie", externalId: "1" },
                title: "A Chegada",
                originalTitle: "Arrival",
                posterPath: "/abc.jpg",
                releaseDate: "2016-11-10",
              },
              cand("2", "Arrival"),
            ],
            preselected: null,
          })}
          busy={false}
          onConfirm={() => {}}
          onIgnore={() => {}}
          onSearch={async () => null}
        />
      </ul>,
    );
    expect(screen.getByText("Título original: Arrival")).toBeDefined();
    expect(screen.getAllByText(/Título original/)).toHaveLength(1);
  });

  it("sem candidatos só dá para ignorar", async () => {
    const onIgnore = vi.fn();
    render(
      <ul>
        <ImportPendingRow
          pending={pending({ candidates: [], preselected: null })}
          busy={false}
          onConfirm={() => {}}
          onIgnore={onIgnore}
          onSearch={async () => null}
        />
      </ul>,
    );
    expect(
      screen
        .getByRole("button", { name: "Confirmar" })
        .hasAttribute("disabled"),
    ).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Ignorar" }));
    expect(onIgnore).toHaveBeenCalled();
  });

  it("episódios da mesma série aparecem numa linha só, com a contagem", () => {
    render(
      <ul>
        <ImportPendingRow
          pending={pending({
            kind: "episode",
            rawTitle: "Black Mirror",
            seasonNumber: 1,
            episodeNumber: 2,
            candidates: [],
            preselected: null,
          })}
          count={12}
          busy={false}
          onConfirm={() => {}}
          onIgnore={() => {}}
          onSearch={async () => null}
        />
      </ul>,
    );
    expect(screen.getByText("Black Mirror (12 episódios)")).toBeTruthy();
  });
});
