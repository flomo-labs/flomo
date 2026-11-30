// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QuickAddButton, type QuickAddLabels } from "./quick-add-button";

const {
  push,
  addTitleByRef,
  removeFromLibrary,
  refsInLibrary,
  changeTitleStatus,
  toast,
} = vi.hoisted(() => ({
  push: vi.fn(),
  refsInLibrary: vi.fn(),
  changeTitleStatus: vi.fn(),
  addTitleByRef: vi.fn(),
  removeFromLibrary: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/app/_library/actions", () => ({
  addTitleByRef,
  removeFromLibrary,
  refsInLibrary,
  changeTitleStatus,
  changeTitleHidden: vi.fn(),
}));
vi.mock("sonner", () => ({ toast }));

const labels: QuickAddLabels = {
  add: "Adicionar {title} à biblioteca",
  remove: "Remover {title} de Quero ver",
  state: "{title} está em {status}",
  addShort: "Quero ver",
  statuses: {
    watchlist: "Quero ver",
    watching: "Assistindo",
    paused: "Pausado",
    watched: "Assistido",
    dropped: "Abandonado",
  },
  added: "{title} guardado em Quero ver",
  alreadyIn: "{title} já está na sua biblioteca",
  removed: "{title} saiu de Quero ver",
  undo: "Desfazer",
  failed: "Falhou",
};
const target = { mediaType: "tv", externalId: "1" } as const;

function renderButton(
  state: {
    status: "watchlist" | "watching";
    titleId: string;
    hidden: boolean;
  } | null,
) {
  render(
    <QuickAddButton
      target={target}
      title="Dark"
      state={state}
      variant="labeled"
      labels={labels}
    />,
  );
}

beforeEach(() => {
  addTitleByRef.mockReset();
  removeFromLibrary.mockReset();
  refsInLibrary.mockReset();
  refsInLibrary.mockResolvedValue({
    ok: true,
    value: [{ ref: target, titleId: "t1", status: "watchlist", hidden: false }],
  });
  toast.success.mockReset();
  push.mockReset();
});
afterEach(cleanup);

describe("QuickAddButton", () => {
  it("fora da biblioteca: adiciona e passa a oferecer a remoção, com Desfazer", async () => {
    addTitleByRef.mockResolvedValue({
      ok: true,
      value: { titleId: "t1", added: true },
    });
    removeFromLibrary.mockResolvedValue({ ok: true, value: {} });
    renderButton(null);
    await userEvent.click(
      screen.getByRole("button", { name: "Adicionar Dark à biblioteca" }),
    );
    await screen.findByRole("button", { name: "Remover Dark de Quero ver" });
    // "Desfazer" do aviso remove o que foi adicionado.
    const options = toast.success.mock.calls[0][1];
    options.action.onClick();
    await waitFor(() =>
      expect(removeFromLibrary).toHaveBeenCalledWith({ titleId: "t1" }),
    );
    await screen.findByRole("button", { name: "Adicionar Dark à biblioteca" });
  });

  it("em Quero ver: clicar remove e Desfazer guarda de novo", async () => {
    removeFromLibrary.mockResolvedValue({ ok: true, value: {} });
    addTitleByRef.mockResolvedValue({
      ok: true,
      value: { titleId: "t1", added: true },
    });
    renderButton({ status: "watchlist", titleId: "t1", hidden: false });
    await userEvent.click(
      screen.getByRole("button", { name: "Remover Dark de Quero ver" }),
    );
    expect(removeFromLibrary).toHaveBeenCalledWith({ titleId: "t1" });
    await screen.findByRole("button", { name: "Adicionar Dark à biblioteca" });
    toast.success.mock.calls[0][1].action.onClick();
    await screen.findByRole("button", { name: "Remover Dark de Quero ver" });
    expect(addTitleByRef).toHaveBeenCalledWith(target);
  });

  it("em Quero ver, mas já mudou de situação em outra aba: mostra a atual e não remove", async () => {
    refsInLibrary.mockResolvedValue({
      ok: true,
      value: [
        { ref: target, titleId: "t1", status: "watching", hidden: false },
      ],
    });
    renderButton({ status: "watchlist", titleId: "t1", hidden: false });
    await userEvent.click(
      screen.getByRole("button", { name: "Remover Dark de Quero ver" }),
    );
    await screen.findByRole("img", { name: "Dark está em Assistindo" });
    expect(removeFromLibrary).not.toHaveBeenCalled();
  });

  it("Desfazer de adicionar, mas já mudou de situação em outra aba: mostra a atual e não remove", async () => {
    addTitleByRef.mockResolvedValue({
      ok: true,
      value: { titleId: "t1", added: true },
    });
    refsInLibrary.mockResolvedValue({
      ok: true,
      value: [
        { ref: target, titleId: "t1", status: "watching", hidden: false },
      ],
    });
    renderButton(null);
    await userEvent.click(screen.getByRole("button"));
    await screen.findByRole("button", { name: "Remover Dark de Quero ver" });
    toast.success.mock.calls[0][1].action.onClick();
    await screen.findByRole("img", { name: "Dark está em Assistindo" });
    expect(removeFromLibrary).not.toHaveBeenCalled();
  });

  it("adicionar um título que já estava guardado em outra situação mostra a real", async () => {
    addTitleByRef.mockResolvedValue({
      ok: true,
      value: { titleId: "t1", added: false },
    });
    refsInLibrary.mockResolvedValue({
      ok: true,
      value: [
        { ref: target, titleId: "t1", status: "watching", hidden: false },
      ],
    });
    renderButton(null);
    await userEvent.click(screen.getByRole("button"));
    await screen.findByRole("img", { name: "Dark está em Assistindo" });
  });

  it("outras situações: só o sinal com a situação, sem botão", () => {
    renderButton({ status: "watching", titleId: "t1", hidden: false });
    expect(
      screen.getByRole("img", { name: "Dark está em Assistindo" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(removeFromLibrary).not.toHaveBeenCalled();
  });

  it("visitante: a ação leva ao login", async () => {
    addTitleByRef.mockResolvedValue({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "x" },
    });
    renderButton(null);
    await userEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/entrar"));
  });

  it("com uma ação do menu em andamento, o botão fica travado", async () => {
    let finish: (value: unknown) => void = () => {};
    changeTitleStatus.mockReturnValue(new Promise((r) => (finish = r)));
    render(
      <QuickAddButton
        target={target}
        title="Dark"
        state={{ status: "watchlist", titleId: "t1", hidden: false }}
        variant="labeled"
        labels={labels}
        menu={{
          trigger: "Mais ações para {title}",
          current: "Situação: {status}",
          hide: "Ocultar da lista",
          unhide: "Mostrar de novo",
          paused: "Pausado",
          dropped: "Abandonado",
          remove: "Remover da biblioteca",
          statuses: labels.statuses,
          hidden: "x",
          unhidden: "x",
          statusChanged: "x",
          removed: "x",
          undo: "Desfazer",
          failed: "Falhou",
        }}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Mais ações para Dark" }),
    );
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Pausado" }),
    );
    const button = screen.getByRole("button", {
      name: "Remover Dark de Quero ver",
    }) as HTMLButtonElement;
    await waitFor(() => expect(button.disabled).toBe(true));
    finish({ ok: true, value: {} });
    await waitFor(() => expect(button.isConnected).toBe(false));
  });
});
