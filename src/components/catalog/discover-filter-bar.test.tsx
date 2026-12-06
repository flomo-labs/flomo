// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseDiscoverParams } from "@/lib/discover-url";
import {
  DiscoverFilterBar,
  type DiscoverFilterLabels,
} from "./discover-filter-bar";

const { push, replace } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));

const labels: DiscoverFilterLabels = {
  group: "Filtros",
  media: "Tipo",
  mediaAria: "Tipo de título",
  mediaAll: "Tudo",
  mediaSeries: "Séries",
  mediaMovies: "Filmes",
  mediaNovelas: "Novelas",
  mediaAnimes: "Animes",
  genre: "Gênero",
  genreAria: "Gênero (até 2)",
  provider: "Serviço",
  providerAria: "Serviço de streaming",
  providerAll: "Todos",
  year: "Ano",
  yearAria: "Faixa de anos",
  yearAll: "Todos",
  yearExact: "Ano exato",
  yearBands: {
    "2020s": "2020s",
    "2010s": "2010s",
    "2000s": "2000s",
    before2000: "Antes de 2000",
  },
  rating: "Nota",
  ratingAria: "Nota mínima",
  ratingAll: "Todas",
  ratingSteps: { "3": "3+", "3.5": "3,5+", "4": "4+" },
  sort: "Ordenar",
  sortAria: "Ordenação",
  sorts: {
    votes: "Mais votados",
    rating: "Melhor nota",
    popularity: "Popularidade",
  },
  clear: "Limpar",
  sheet: {
    open: "Filtros",
    title: "Filtros",
    description: "Escolhas valem na hora.",
    apply: "Ver resultados",
    applyCount: "Ver {count} resultados",
    applyOne: "Ver 1 resultado",
  },
};

afterEach(() => {
  cleanup();
  push.mockReset();
  replace.mockReset();
});

describe("DiscoverFilterBar", () => {
  it("o primeiro filtro cria uma entrada no histórico", async () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
      />,
    );
    await userEvent.click(
      screen.getByRole("combobox", { name: "Tipo de título" }),
    );
    await userEvent.click(
      await screen.findByRole("option", { name: "Séries" }),
    );
    expect(push).toHaveBeenCalledWith("/descobrir?tipo=series", {
      scroll: false,
    });
    expect(replace).not.toHaveBeenCalled();
  });

  it("oferece Novelas e Animes e leva o tipo para a URL", async () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
      />,
    );
    await userEvent.click(
      screen.getByRole("combobox", { name: "Tipo de título" }),
    );
    await userEvent.click(
      await screen.findByRole("option", { name: "Novelas" }),
    );
    expect(push).toHaveBeenCalledWith("/descobrir?tipo=novelas", {
      scroll: false,
    });
    expect(
      screen.getByRole("combobox", { name: "Tipo de título" }),
    ).toBeTruthy();
  });

  it("os seguintes substituem a URL e voltam à página 1", async () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({ tipo: "series", pagina: "3" })}
        labels={labels}
        maxYear={2027}
      />,
    );
    await userEvent.click(
      screen.getByRole("combobox", { name: "Tipo de título" }),
    );
    await userEvent.click(
      await screen.findByRole("option", { name: "Filmes" }),
    );
    expect(replace).toHaveBeenCalledWith("/descobrir?tipo=filmes", {
      scroll: false,
    });
    expect(push).not.toHaveBeenCalled();
  });

  it("Limpar só aparece com filtro e volta à URL limpa", async () => {
    const { rerender } = render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
      />,
    );
    expect(screen.queryByRole("button", { name: "Limpar" })).toBeNull();
    rerender(
      <DiscoverFilterBar
        state={parseDiscoverParams({ servico: "8" })}
        labels={labels}
        maxYear={2027}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Limpar" }));
    expect(replace).toHaveBeenCalledWith("/descobrir", { scroll: false });
  });

  it("ano exato válido vai para a URL e inválido não", async () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({ servico: "8" })}
        labels={labels}
        maxYear={2027}
      />,
    );
    const field = screen.getByLabelText("Ano exato");
    await userEvent.type(field, "1800");
    expect(replace).not.toHaveBeenCalled();
    await userEvent.clear(field);
    await userEvent.type(field, "2015");
    expect(replace).toHaveBeenCalledWith("/descobrir?servico=8&ano=2015", {
      scroll: false,
    });
  });

  it("o botão da folha mostra quantos filtros estão ativos, sem contar o tipo", () => {
    const { rerender } = render(
      <DiscoverFilterBar
        state={parseDiscoverParams({ tipo: "series" })}
        labels={labels}
        maxYear={2027}
      />,
    );
    expect(screen.getByRole("button", { name: "Filtros" })).toBeTruthy();
    rerender(
      <DiscoverFilterBar
        state={parseDiscoverParams({
          genero: "drama",
          servico: "8",
          nota: "4",
        })}
        labels={labels}
        maxYear={2027}
      />,
    );
    expect(screen.getByRole("button", { name: "Filtros · 3" })).toBeTruthy();
  });

  it("a folha reaproveita os controles, aplica pela URL e fecha em 'Ver resultados'", async () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Filtros" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeTruthy();
    await userEvent.click(
      within(dialog).getByRole("combobox", { name: "Nota mínima" }),
    );
    await userEvent.click(await screen.findByRole("option", { name: "4+" }));
    expect(push).toHaveBeenCalledWith("/descobrir?nota=4", { scroll: false });
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Ver resultados",
      }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
