// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  TitleQuickActions,
  type TitleQuickActionsLabels,
  type TitleQuickActionsState,
} from "./title-quick-actions";

const {
  addTitleByRef,
  changeTitleHidden,
  changeTitleStatus,
  removeFromLibrary,
  toast,
} = vi.hoisted(() => ({
  addTitleByRef: vi.fn(),
  changeTitleHidden: vi.fn(),
  changeTitleStatus: vi.fn(),
  removeFromLibrary: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/app/_library/actions", () => ({
  addTitleByRef,
  changeTitleHidden,
  changeTitleStatus,
  removeFromLibrary,
}));
vi.mock("sonner", () => ({ toast }));

const labels: TitleQuickActionsLabels = {
  trigger: "Mais ações para {title}",
  current: "Situação: {status}",
  hide: "Ocultar da lista",
  unhide: "Mostrar de novo",
  paused: "Pausado",
  dropped: "Abandonado",
  remove: "Remover da biblioteca",
  statuses: {
    watchlist: "Quero ver",
    watching: "Assistindo",
    paused: "Pausado",
    watched: "Assistido",
    dropped: "Abandonado",
  },
  hidden: "{title} oculto",
  unhidden: "{title} voltou",
  statusChanged: "{title} em {status}",
  removed: "{title} saiu",
  undo: "Desfazer",
  failed: "Falhou",
};
const target = { mediaType: "tv", externalId: "1" } as const;
const ok = { ok: true, value: {} };
const onChange = vi.fn();

function setup(partial: Partial<TitleQuickActionsState> = {}) {
  const state = {
    status: "watching",
    titleId: "t1",
    hidden: false,
    ...partial,
  } as TitleQuickActionsState;
  render(
    <TitleQuickActions
      target={target}
      title="Dark"
      state={state}
      labels={labels}
      onChange={onChange}
      exclusive={async (task) => task()}
      pending={false}
    />,
  );
}

async function open() {
  await userEvent.click(
    screen.getByRole("button", { name: "Mais ações para Dark" }),
  );
}

beforeEach(() => {
  for (const m of [
    addTitleByRef,
    changeTitleHidden,
    changeTitleStatus,
    removeFromLibrary,
    onChange,
    toast.success,
    toast.error,
  ])
    m.mockReset();
  changeTitleHidden.mockResolvedValue(ok);
  changeTitleStatus.mockResolvedValue(ok);
  removeFromLibrary.mockResolvedValue(ok);
});
afterEach(cleanup);

describe("TitleQuickActions", () => {
  it("mostra a situação atual e as ações, sem Assistindo nem Assistido", async () => {
    setup();
    await open();
    expect(await screen.findByText("Situação: Assistindo")).toBeTruthy();
    for (const name of [
      "Ocultar da lista",
      "Pausado",
      "Abandonado",
      "Remover da biblioteca",
    ]) {
      expect(
        screen.getByRole(
          name === "Ocultar da lista" || name === "Remover da biblioteca"
            ? "menuitem"
            : "menuitemradio",
          { name },
        ),
      ).toBeTruthy();
    }
    expect(
      screen.queryByRole("menuitemradio", { name: "Assistindo" }),
    ).toBeNull();
  });

  it("oculto: oferece Mostrar de novo e Desfazer oculta outra vez", async () => {
    setup({ hidden: true });
    await open();
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Mostrar de novo" }),
    );
    await waitFor(() =>
      expect(changeTitleHidden).toHaveBeenCalledWith({
        titleId: "t1",
        hidden: false,
      }),
    );
    expect(onChange).toHaveBeenCalledWith({
      status: "watching",
      titleId: "t1",
      hidden: false,
    });
    toast.success.mock.calls[0][1].action.onClick();
    await waitFor(() =>
      expect(changeTitleHidden).toHaveBeenLastCalledWith({
        titleId: "t1",
        hidden: true,
      }),
    );
  });

  it("Pausado muda a situação e Desfazer devolve a anterior", async () => {
    setup();
    await open();
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Pausado" }),
    );
    // Escolher uma situação fecha o menu, como os demais itens.
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await waitFor(() =>
      expect(changeTitleStatus).toHaveBeenCalledWith({
        titleId: "t1",
        status: "paused",
      }),
    );
    toast.success.mock.calls[0][1].action.onClick();
    await waitFor(() =>
      expect(changeTitleStatus).toHaveBeenLastCalledWith({
        titleId: "t1",
        status: "watching",
      }),
    );
  });

  it("de Assistido, mudar a situação não oferece Desfazer", async () => {
    setup({ status: "watched" });
    await open();
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Abandonado" }),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(toast.success.mock.calls[0][1].action).toBeUndefined();
  });

  it("Remover tira da biblioteca e Desfazer guarda de novo com situação e oculto", async () => {
    addTitleByRef.mockResolvedValue({
      ok: true,
      value: { titleId: "t2", added: true },
    });
    setup({ status: "paused", hidden: true });
    await open();
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Remover da biblioteca" }),
    );
    await waitFor(() =>
      expect(removeFromLibrary).toHaveBeenCalledWith({ titleId: "t1" }),
    );
    expect(onChange).toHaveBeenCalledWith(null);
    toast.success.mock.calls[0][1].action.onClick();
    await waitFor(() =>
      expect(changeTitleHidden).toHaveBeenCalledWith({
        titleId: "t2",
        hidden: true,
      }),
    );
    expect(addTitleByRef).toHaveBeenCalledWith(target);
    expect(changeTitleStatus).toHaveBeenCalledWith({
      titleId: "t2",
      status: "paused",
    });
  });

  it("erro: avisa e não muda o estado", async () => {
    removeFromLibrary.mockResolvedValue({
      ok: false,
      error: { code: "X", message: "x" },
    });
    setup();
    await open();
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Remover da biblioteca" }),
    );
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(onChange).not.toHaveBeenCalled();
  });
});
