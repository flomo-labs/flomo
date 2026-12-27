// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SearchItem } from "@/domain/catalog/types";
import { DiscoverUnseenGrid } from "./discover-unseen-grid";

const { loadMoreUnseen } = vi.hoisted(() => ({ loadMoreUnseen: vi.fn() }));
vi.mock("@/app/_catalog/discover-unseen-actions", () => ({ loadMoreUnseen }));

const labels = {
  poster: "Pôster de {title}",
  note: "Vieram menos títulos.",
  loadMore: "Mostrar mais",
  loading: "Carregando…",
  loadFailed: "Falhou.",
};

function item(id: string): SearchItem {
  return {
    ref: { mediaType: "movie", externalId: id },
    title: `Filme ${id}`,
    posterPath: null,
    releaseDate: "2020-01-01",
  } as SearchItem;
}

afterEach(() => {
  cleanup();
  loadMoreUnseen.mockReset();
});

function setup() {
  render(
    <DiscoverUnseenGrid
      input={{ page: 1 }}
      initialItems={[item("1")]}
      initialNextPage={4}
      initialCut={false}
      labels={labels}
    />,
  );
}

describe("DiscoverUnseenGrid", () => {
  it("continua na página indicada, sem repetir, até acabar", async () => {
    loadMoreUnseen.mockResolvedValue({
      items: [item("1"), item("2")],
      nextPage: null,
      cut: true,
    });
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Mostrar mais" }));
    expect(loadMoreUnseen).toHaveBeenCalledWith({ page: 4 });
    expect(screen.getByRole("status").textContent).toBe(labels.note);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Mostrar mais" })).toBeNull();
  });

  it("falha avisa e deixa tentar de novo", async () => {
    loadMoreUnseen.mockResolvedValue(null);
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Mostrar mais" }));
    expect(screen.getByRole("alert").textContent).toBe("Falhou.");
    expect(screen.getByRole("button", { name: "Mostrar mais" })).toBeTruthy();
  });
});
