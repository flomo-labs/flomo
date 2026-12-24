// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LibraryFilters } from "./library-filters";

const paths = { all: "/biblioteca", tv: "/biblioteca/series" } as const;

function setup() {
  return render(
    <LibraryFilters
      views={["grouped", "posters"] as const}
      types={["all", "tv"] as const}
      initialType="all"
      typePaths={paths}
      lists={{
        "grouped:all": <Link href="/biblioteca/series">Séries</Link>,
        "grouped:tv": <p>só séries</p>,
        "posters:all": <p>mosaico</p>,
        "posters:tv": <p>mosaico séries</p>,
      }}
      labels={{
        title: "Biblioteca",
        filter: "Filtros",
        view: { grouped: "Por situação", posters: "Pôsteres" },
        views: "Visualização",
        types: "Tipo",
        type: { all: "Tudo", tv: "Séries" },
      }}
    />,
  );
}

describe("LibraryFilters", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("o link do título de seção troca o tipo, mesmo depois de voltar a Tudo", async () => {
    const replace = vi.spyOn(window.history, "replaceState");
    setup();
    for (let i = 0; i < 2; i++) {
      fireEvent.click(screen.getByRole("link", { name: "Séries" }));
      expect(screen.getByText("só séries")).toBeTruthy();
      await userEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
      await userEvent.click(
        await screen.findByRole("menuitemradio", { name: "Tudo" }),
      );
      await waitFor(() => expect(screen.queryByText("só séries")).toBeNull());
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    }
    expect(replace).toHaveBeenCalledWith(null, "", "/biblioteca/series");
  });

  it("o menu Filtros troca a visão e o tipo e mostra a contagem", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Filtros" }));
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Pôsteres" }),
    );
    expect(screen.getByText("mosaico")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Filtros · 1" })).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Filtros · 1" }));
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Séries" }),
    );
    expect(screen.getByText("mosaico séries")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Filtros · 2" })).toBeTruthy();
  });
});
