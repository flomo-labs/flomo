// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { writeComment } from "../_comments/actions";
import { loadFollowingSheetDetails } from "./following-sheet-actions";
import { FollowingSheet, type FollowingSheetLabels } from "./following-sheet";
import type { FollowingRow } from "./following-list";

vi.mock("./actions", () => ({
  markEpisode: vi.fn(),
  markMovie: vi.fn(),
}));
vi.mock("./following-sheet-actions", () => ({
  loadFollowingSheetDetails: vi.fn(),
}));
vi.mock("../_reactions/panel-actions", () => ({
  loadReactionPanel: vi.fn(async () => null),
}));
vi.mock("../_reactions/actions", () => ({}));
vi.mock("../_ratings/actions", () => ({}));
vi.mock("../_comments/actions", () => ({
  writeComment: vi.fn(),
  editComment: vi.fn(),
}));
vi.mock("./following-sheet-subviews", () => ({
  FollowingSheetSubview: () => null,
}));
vi.mock("@/app/_ratings/comparison-flow", () => ({
  ComparisonFlow: () => null,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// Cada texto é o próprio nome da chave, em qualquer profundidade.
const text = (name: string): unknown =>
  new Proxy(
    {},
    {
      get: (_t, key: string) => {
        if (typeof key === "symbol") return undefined;
        if (key === "options") return Array(10).fill("meia estrela");
        return ["stars", "comment", "reactions"].includes(key)
          ? text(key)
          : `${name}.${key}`;
      },
    },
  );
const labels = new Proxy(
  {},
  {
    get: (_t, key: string) =>
      ({
        openTitle: "Abrir o título",
        openEpisode: "Abrir o episódio",
        close: "Fechar",
        noOverview: "Sem sinopse.",
        writeComment: "Escrever comentário",
        viewComment: "Ver seu comentário",
        comment: {
          body: "Seu comentário",
          placeholder: "Escreva",
          spoilers: "Tem spoiler",
          counter: "{count} / {max}",
          submit: "Publicar",
          cancel: "Cancelar",
          failed: "Falhou",
        },
      })[key] ?? text(key),
  },
) as FollowingSheetLabels;

const episode = {
  titleId: "serie",
  title: "Série",
  href: "/titulo/serie",
  episodeHref: "/episodio/ep",
  position: "T1:E2",
  episodeName: "Episódio 2",
  mark: { kind: "episode", episodeId: "ep" },
} as unknown as FollowingRow;
const movie = {
  titleId: "filme",
  title: "Filme",
  href: "/titulo/filme",
  mark: { kind: "movie", titleId: "filme" },
} as unknown as FollowingRow;

function seen(myCommentId: string | null = null) {
  vi.mocked(loadFollowingSheetDetails).mockResolvedValue({
    name: null,
    overview: "Sinopse",
    stillPath: null,
    watched: {
      eventId: "e1",
      dateLabel: "30/12/2026",
      records: [{ eventId: "e1", dateLabel: "30/12/2026" }],
    },
    rating: null,
    myCommentId,
    today: "2026-12-30",
    releaseDate: null,
  });
}

const open = (row: FollowingRow) =>
  render(<FollowingSheet row={row} labels={labels} onClose={() => {}} />);

describe("comentário na folha dos Seguintes (#788)", () => {
  it("o campo só abre ao tocar, com spoiler marcado no episódio", async () => {
    seen();
    open(episode);
    const write = await screen.findByRole("button", {
      name: "Escrever comentário",
    });
    expect(screen.queryByRole("textbox")).toBeNull();
    await userEvent.click(write);
    expect(screen.getByRole("textbox")).toBeTruthy();
    expect(screen.getByRole("checkbox").getAttribute("aria-checked")).toBe(
      "true",
    );
  });

  it("publica no episódio e mostra o erro do envio", async () => {
    seen();
    vi.mocked(writeComment).mockResolvedValue({
      ok: false,
      error: { code: "X", message: "Sem conexão" },
    } as never);
    open(episode);
    await userEvent.click(
      await screen.findByRole("button", { name: "Escrever comentário" }),
    );
    await userEvent.type(screen.getByRole("textbox"), "Bom");
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Sem conexão"),
    );
    expect(writeComment).toHaveBeenCalledWith({
      titleId: "serie",
      episodeId: "ep",
      body: "Bom",
      containsSpoilers: true,
    });
  });

  it("no filme o alvo é o título e o spoiler vem desmarcado", async () => {
    seen();
    vi.mocked(writeComment).mockResolvedValue({ ok: true, value: {} } as never);
    open(movie);
    await userEvent.click(
      await screen.findByRole("button", { name: "Escrever comentário" }),
    );
    await userEvent.type(screen.getByRole("textbox"), "Bom");
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));
    await waitFor(() =>
      expect(writeComment).toHaveBeenCalledWith({
        titleId: "filme",
        body: "Bom",
        containsSpoilers: false,
      }),
    );
  });

  it("com comentário publicado, leva a ele em vez de abrir o campo", async () => {
    seen("c1");
    open(episode);
    const view = await screen.findByRole("button", {
      name: "Ver seu comentário",
    });
    expect(view.getAttribute("href")).toBe("/episodio/ep?comentario=c1");
  });
});
