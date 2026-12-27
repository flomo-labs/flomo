// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DiscoverCountProvider,
  DiscoverCountReporter,
} from "./discover-result-count";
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
  genre: "Gênero (até 2)",
  provider: "Serviço",
  providerAll: "Todos",
  year: "Ano",
  yearAll: "Todos",
  yearExactItem: "Ano exato…",
  yearExact: {
    title: "Ano exato",
    description: "Digite os 4 dígitos.",
    field: "Ano exato",
    invalid: "Digite um ano entre 1900 e 2027.",
    confirm: "Aplicar",
  },
  yearBands: {
    "2020s": "2020s",
    "2010s": "2010s",
    "2000s": "2000s",
    before2000: "Antes de 2000",
  },
  rating: "Nota",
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
  hideSeen: "Ocultar o que já vi",
  count: { one: "1 título", other: "{count} títulos" },
  active: { group: "Filtros ativos", remove: "Remover filtro {name}" },
  pin: {
    pin: "Fixar filtros",
    unpin: "Desafixar filtros",
    aside: "Filtros fixados",
  },
  sheet: {
    open: "Filtros",
    title: "Filtros",
    description: "Escolhas valem na hora.",
    confirm: "Concluir",
  },
};

let desktop = false;
beforeEach(() => {
  desktop = false;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: desktop && query.includes("768"),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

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

  it("o botão de filtros mostra quantos filtros do painel estão ativos, sem contar tipo e ordem", () => {
    const { rerender } = render(
      <DiscoverFilterBar
        state={parseDiscoverParams({ tipo: "series", ordem: "rating" })}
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

  it("no celular a folha aplica pela URL e fecha no ✓", async () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Filtros" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("radio", { name: "4+" }));
    expect(push).toHaveBeenCalledWith("/descobrir?nota=4", { scroll: false });
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Concluir" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("no desktop os mesmos filtros abrem num painel ancorado", async () => {
    desktop = true;
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Filtros" }));
    await userEvent.click(
      await screen.findByRole("radio", { name: "Netflix" }),
    );
    expect(push).toHaveBeenCalledWith("/descobrir?servico=8", {
      scroll: false,
    });
  });

  it("gênero aceita até 2 e desabilita o 3º", async () => {
    desktop = true;
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({ genero: "drama,comedia" })}
        labels={labels}
        maxYear={2027}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Filtros · 1" }));
    const boxes = await screen.findAllByRole("checkbox");
    expect(boxes.filter((b) => (b as HTMLButtonElement).disabled).length).toBe(
      boxes.length - 2,
    );
  });

  it("Limpar do painel tira só os filtros do painel e mantém o tipo", async () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({ tipo: "series", servico: "8" })}
        labels={labels}
        maxYear={2027}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Filtros · 1" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Limpar" }),
    );
    expect(replace).toHaveBeenCalledWith("/descobrir?tipo=series", {
      scroll: false,
    });
  });

  it("ano exato abre um diálogo, vale ao completar o 4º dígito e inválido não", async () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({ servico: "8" })}
        labels={labels}
        maxYear={2027}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Filtros · 1" }));
    await userEvent.click(
      await screen.findByRole("radio", { name: /Ano exato…/ }),
    );
    const field = await screen.findByRole("textbox", { name: "Ano exato" });
    await userEvent.type(field, "1800");
    expect(replace).not.toHaveBeenCalled();
    await userEvent.clear(field);
    await userEvent.type(field, "2015");
    expect(replace).toHaveBeenCalledWith("/descobrir?servico=8&ano=2015", {
      scroll: false,
    });
  });

  it("fixado mostra a coluna com landmark e desafixar grava a escolha", async () => {
    const onPinnedChange = vi.fn();
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
        pinned
        onPinnedChange={onPinnedChange}
      >
        <p>grade</p>
      </DiscoverFilterBar>,
    );
    const aside = screen.getByLabelText("Filtros fixados", {
      selector: "aside",
    });
    expect(
      within(aside).getByRole("group", { name: "Gênero (até 2)" }),
    ).toBeTruthy();
    expect(screen.getByText("grade")).toBeTruthy();
    const unpin = within(aside).getByRole("button", {
      name: "Desafixar filtros",
    });
    expect(unpin.getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(unpin);
    expect(onPinnedChange).toHaveBeenCalledWith(false);
    expect(screen.queryByLabelText("Filtros fixados")).toBeNull();
  });

  it("sem fixar não há coluna e o painel ancorado oferece Fixar", async () => {
    desktop = true;
    const onPinnedChange = vi.fn();
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
        onPinnedChange={onPinnedChange}
      />,
    );
    expect(screen.queryByLabelText("Filtros fixados")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Filtros" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Fixar filtros" }),
    );
    expect(onPinnedChange).toHaveBeenCalledWith(true);
    expect(
      screen.getByLabelText("Filtros fixados", { selector: "aside" }),
    ).toBeTruthy();
  });

  it("mostra a contagem e acompanha o total da grade", () => {
    render(
      <DiscoverCountProvider>
        <DiscoverFilterBar
          state={parseDiscoverParams({})}
          labels={labels}
          maxYear={2027}
        />
        <DiscoverCountReporter count={1248} />
      </DiscoverCountProvider>,
    );
    expect(screen.getByText("1.248 títulos")).toBeTruthy();
  });

  it("sem o total não mostra texto de contagem", () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
      />,
    );
    expect(screen.queryByText(/títulos?$/)).toBeNull();
  });

  it("remove um filtro ativo por vez pelo chip", async () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({ servico: "8", nota: "4" })}
        labels={labels}
        maxYear={2027}
      />,
    );
    const region = screen.getByRole("list", { name: "Filtros ativos" });
    expect(within(region).getAllByRole("button")).toHaveLength(2);
    await userEvent.click(
      within(region).getByRole("button", { name: "Remover filtro 4+" }),
    );
    expect(replace).toHaveBeenCalledWith("/descobrir?servico=8", {
      scroll: false,
    });
  });

  it("sem filtro ativo não há chips", () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
      />,
    );
    const region = screen.getByRole("list", { name: "Filtros ativos" });
    expect(within(region).queryAllByRole("button")).toHaveLength(0);
  });

  it("visitante não vê o chip de ocultar o que já viu", () => {
    render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Ocultar o que já vi" }),
    ).toBeNull();
  });

  it("o chip liga e desliga pela URL e anuncia o estado", async () => {
    const { rerender } = render(
      <DiscoverFilterBar
        state={parseDiscoverParams({})}
        labels={labels}
        maxYear={2027}
        canHideSeen
      />,
    );
    const chip = () =>
      screen.getByRole("button", { name: "Ocultar o que já vi" });
    expect(chip().getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(chip());
    expect(push).toHaveBeenCalledWith("/descobrir?ocultar=vistos", {
      scroll: false,
    });
    rerender(
      <DiscoverFilterBar
        state={parseDiscoverParams({ ocultar: "vistos" })}
        labels={labels}
        maxYear={2027}
        canHideSeen
      />,
    );
    expect(chip().getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(chip());
    expect(replace).toHaveBeenCalledWith("/descobrir", { scroll: false });
  });
});
