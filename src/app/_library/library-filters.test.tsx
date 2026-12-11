// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
        filter: "Filtros",
        view: { grouped: "Por situação", posters: "Pôsteres" },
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

  it("o link do título de seção troca o tipo, mesmo depois de voltar a Tudo", () => {
    const replace = vi.spyOn(window.history, "replaceState");
    setup();
    for (let i = 0; i < 2; i++) {
      fireEvent.click(screen.getByRole("link", { name: "Séries" }));
      expect(screen.getByText("só séries")).toBeTruthy();
      fireEvent.click(screen.getByRole("tab", { name: "Tudo" }));
      expect(screen.queryByText("só séries")).toBeNull();
    }
    expect(replace).toHaveBeenCalledWith(null, "", "/biblioteca/series");
  });

  it("o botão de filtro troca a visão e o tipo continua", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Filtros" }));
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Pôsteres" }),
    );
    expect(screen.getByText("mosaico")).toBeTruthy();
  });
});
