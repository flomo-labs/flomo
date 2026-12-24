// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StoryShareDialog, type StoryShareLabels } from "./story-share-dialog";

const labels: StoryShareLabels = {
  title: "Compartilhar story",
  model: "Modelo",
  holofote: "Holofote",
  telaCheia: "Tela cheia",
  showRating: "Mostrar nota",
  showDate: "Mostrar data",
  preview: "Prévia do story",
  loading: "Gerando a imagem",
  share: "Compartilhar",
  download: "Baixar imagem",
  retry: "Tentar de novo",
  failed: "Falhou",
  shareFailed: "Não compartilhou",
};

const fetchMock = vi.fn();

function open(hasRating = true) {
  render(
    <StoryShareDialog
      open
      onOpenChange={() => {}}
      target={{ episodeId: "ep-1" }}
      hasRating={hasRating}
      labels={labels}
    />,
  );
}

beforeEach(() => {
  fetchMock.mockImplementation(async () => new Response("png"));
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = vi.fn(() => "blob:story");
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "canShare");
});

describe("StoryShareDialog", () => {
  it("pede a imagem com o modelo e o que foi escondido", async () => {
    open();
    await screen.findByAltText("Prévia do story");
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/story?episodio=ep-1&modelo=holofote",
      expect.anything(),
    );

    await userEvent.click(screen.getByRole("tab", { name: "Tela cheia" }));
    await userEvent.click(screen.getByRole("switch", { name: "Mostrar nota" }));
    await userEvent.click(screen.getByRole("switch", { name: "Mostrar data" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenLastCalledWith(
        "/api/story?episodio=ep-1&modelo=tela-cheia&nota=0&data=0",
        expect.anything(),
      ),
    );
  });

  it("compartilha o arquivo pelo menu do sistema quando há suporte", async () => {
    const share = vi.fn(async () => {});
    Object.assign(navigator, { share, canShare: () => true });
    open();
    await userEvent.click(
      await screen.findByRole("button", { name: "Compartilhar" }),
    );
    expect(share).toHaveBeenCalledWith({ files: [expect.any(File)] });
    expect(screen.getByRole("button", { name: "Baixar imagem" })).toBeTruthy();
  });

  it("sem suporte, só baixa a imagem", async () => {
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    open(false);
    await screen.findByAltText("Prévia do story");
    expect(screen.queryByRole("button", { name: "Compartilhar" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Mostrar nota" })).toBeNull();
    await userEvent.click(
      screen.getByRole("button", { name: "Baixar imagem" }),
    );
    expect(click).toHaveBeenCalledOnce();
    click.mockRestore();
  });

  it("mostra o erro do servidor e tenta de novo", async () => {
    fetchMock.mockImplementationOnce(async () =>
      Response.json(
        { error: { message: "Muitas requisições." } },
        { status: 429 },
      ),
    );
    open();
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Muitas requisições.",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo" }),
    );
    expect(await screen.findByAltText("Prévia do story")).toBeTruthy();
  });
});
