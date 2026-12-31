// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DiscoverCustomize } from "./discover-customize";

const actions = vi.hoisted(() => ({
  save: vi.fn(async () => ({ ok: true })),
  reset: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/app/_catalog/discover-preferences-actions", () => ({
  saveDiscoverPreferencesAction: actions.save,
  resetDiscoverPreferencesAction: actions.reset,
}));

const names = {
  trending: "Em alta",
  friends_watched: "Amigos",
  now_playing: "Nos cinemas",
  friends_trending: "Amigos em alta",
  friends_rated: "Amigos avaliaram",
  because_you_watched: "Porque",
  also_watched: "Também",
  popular: "Populares",
};

function open() {
  render(
    <DiscoverCustomize
      preferences={{
        order: ["trending", "friends_watched", "now_playing"],
        hidden: [],
      }}
      available={["trending", "now_playing"]}
      names={names}
      labels={{
        open: "Personalizar",
        title: "Personalizar",
        description: "Ordem",
        close: "Fechar",
        cancel: "Cancelar",
        done: "Concluir",
        restore: "Restaurar padrão",
        failed: "Falhou",
        list: {
          show: "Mostrar {list}",
          up: "Subir {list}",
          down: "Descer {list}",
          position: "{list}: {position} de {total}",
        },
      }}
    />,
  );
  return userEvent.click(screen.getByRole("button", { name: "Personalizar" }));
}

const click = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

describe("DiscoverCustomize", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("grava ordem e ocultas só ao concluir, sem mover o que a pessoa não vê", async () => {
    await open();
    expect(within(screen.getByRole("list")).queryByText("Amigos")).toBeNull();
    await click("Subir Nos cinemas");
    await userEvent.click(
      screen.getByRole("switch", { name: "Mostrar Em alta" }),
    );
    expect(actions.save).not.toHaveBeenCalled();
    await click("Concluir");
    expect(actions.save).toHaveBeenCalledWith({
      order: ["now_playing", "friends_watched", "trending"],
      hidden: ["trending"],
    });
  });

  it("cancelar não grava", async () => {
    await open();
    await click("Subir Nos cinemas");
    await click("Cancelar");
    expect(actions.save).not.toHaveBeenCalled();
    expect(actions.reset).not.toHaveBeenCalled();
  });

  it("restaurar padrão apaga a preferência ao concluir", async () => {
    await open();
    await click("Restaurar padrão");
    await click("Concluir");
    expect(actions.reset).toHaveBeenCalled();
    expect(actions.save).not.toHaveBeenCalled();
  });
});
