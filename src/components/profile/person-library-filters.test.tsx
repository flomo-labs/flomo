// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PersonLibraryFilters } from "./person-library-filters";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const props = {
  base: "/perfil/ana/biblioteca",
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
  labels: { kind: "Tipo", filter: "Filtrar por situação", status: "Situação" },
};

describe("PersonLibraryFilters", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("trocar o tipo navega e mantém a situação", async () => {
    render(<PersonLibraryFilters {...props} kind="tudo" status="watching" />);
    await userEvent.click(screen.getByRole("tab", { name: "Filmes" }));
    expect(push).toHaveBeenCalledWith(
      "/perfil/ana/biblioteca?tipo=filmes&situacao=watching",
      { scroll: false },
    );
  });

  it("voltar para Tudo tira o tipo da URL", async () => {
    render(<PersonLibraryFilters {...props} kind="series" status={undefined} />);
    await userEvent.click(screen.getByRole("tab", { name: "Tudo" }));
    expect(push).toHaveBeenCalledWith("/perfil/ana/biblioteca", {
      scroll: false,
    });
  });

  it("escolher a situação no menu do filtro navega e mantém o tipo", async () => {
    render(<PersonLibraryFilters {...props} kind="series" status={undefined} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Filtrar por situação" }),
    );
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Assistidos" }),
    );
    expect(push).toHaveBeenCalledWith(
      "/perfil/ana/biblioteca?tipo=series&situacao=watched",
      { scroll: false },
    );
  });
});
