// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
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
};

afterEach(() => {
  cleanup();
  push.mockReset();
  replace.mockReset();
});

describe("DiscoverFilterBar", () => {
  it("o primeiro filtro cria uma entrada no histórico", async () => {
    render(
      <DiscoverFilterBar state={parseDiscoverParams({})} labels={labels} />,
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

  it("os seguintes substituem a URL e voltam à página 1", async () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({ tipo: "series", pagina: "3" })}
        labels={labels}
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
      <DiscoverFilterBar state={parseDiscoverParams({})} labels={labels} />,
    );
    expect(screen.queryByRole("button", { name: "Limpar" })).toBeNull();
    rerender(
      <DiscoverFilterBar
        state={parseDiscoverParams({ servico: "8" })}
        labels={labels}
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
});
