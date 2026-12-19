// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PersonLibraryFilters } from "./person-library-filters";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const props = {
  base: "/perfil/ana/biblioteca",
  view: "grouped" as const,
  viewOptions: [
    { value: "grouped" as const, label: "Por situação" },
    { value: "posters" as const, label: "Pôsteres" },
    { value: "list" as const, label: "Lista" },
  ],
  kindOptions: [
    { value: "tudo" as const, label: "Tudo" },
    { value: "series" as const, label: "Séries" },
    { value: "filmes" as const, label: "Filmes" },
  ],
  statusOptions: [
    { value: "", label: "Todas" },
    { value: "watching", label: "Assistindo" },
    { value: "watched", label: "Assistidos" },
  ],
  labels: {
    kind: "Tipo",
    filter: "Filtros",
    view: "Visualização",
    status: "Situação",
  },
};

describe("PersonLibraryFilters", () => {
  it("o botão mostra a contagem de grupos fora do padrão", () => {
    render(<PersonLibraryFilters {...props} kind="series" status="watched" />);
    expect(
      screen.getByRole("button", { name: /^Filtros/ }).textContent,
    ).toContain("2");
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("trocar o tipo navega e mantém a situação", async () => {
    render(<PersonLibraryFilters {...props} kind="tudo" status="watching" />);
    await userEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Filmes" }),
    );
    expect(push).toHaveBeenCalledWith(
      "/perfil/ana/biblioteca?tipo=filmes&situacao=watching",
      { scroll: false },
    );
  });

  it("voltar para Tudo tira o tipo da URL", async () => {
    render(
      <PersonLibraryFilters {...props} kind="series" status={undefined} />,
    );
    await userEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Tudo" }),
    );
    expect(push).toHaveBeenCalledWith("/perfil/ana/biblioteca", {
      scroll: false,
    });
  });

  it("escolher a situação no menu do filtro navega e mantém o tipo", async () => {
    render(
      <PersonLibraryFilters {...props} kind="series" status={undefined} />,
    );
    await userEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Assistidos" }),
    );
    expect(push).toHaveBeenCalledWith(
      "/perfil/ana/biblioteca?tipo=series&situacao=watched",
      { scroll: false },
    );
  });

  it("escolher a visão no menu vai para a URL e mantém tipo e situação", async () => {
    render(<PersonLibraryFilters {...props} kind="filmes" status="watching" />);
    await userEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Pôsteres" }),
    );
    expect(push).toHaveBeenCalledWith(
      "/perfil/ana/biblioteca?tipo=filmes&visao=posteres&situacao=watching",
      { scroll: false },
    );
  });

  it("voltar para Por situação tira a visão da URL", async () => {
    render(
      <PersonLibraryFilters
        {...props}
        view="list"
        kind="tudo"
        status={undefined}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Por situação" }),
    );
    expect(push).toHaveBeenCalledWith("/perfil/ana/biblioteca", {
      scroll: false,
    });
  });
});
