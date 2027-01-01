// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Notice } from "@/content/notices";
import { NoticeBanner } from "./notice-banner";

const notice: Notice = {
  id: "teste-1",
  title: "Novidade",
  href: "/configuracoes/privacidade",
  actionLabel: "Ver privacidade",
};

describe("NoticeBanner", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it("mostra o aviso e some ao dispensar, lembrando no navegador", async () => {
    const { unmount } = render(
      <NoticeBanner
        notices={[notice]}
        dismissLabel="Dispensar aviso"
        slot="layout-notice"
      />,
    );
    expect(await screen.findByText("Novidade")).toBeTruthy();
    await userEvent.click(
      screen.getByRole("button", { name: "Dispensar aviso" }),
    );
    expect(screen.queryByText("Novidade")).toBeNull();
    unmount();
    render(
      <NoticeBanner
        notices={[notice]}
        dismissLabel="Dispensar aviso"
        slot="layout-notice"
      />,
    );
    expect(screen.queryByText("Novidade")).toBeNull();
  });

  it("clicar na ação também dispensa", async () => {
    render(
      <NoticeBanner
        notices={[{ ...notice, id: "teste-acao" }]}
        dismissLabel="Dispensar aviso"
        slot="layout-notice"
      />,
    );
    await userEvent.click(
      await screen.findByRole("link", { name: "Ver privacidade" }),
    );
    expect(
      window.localStorage.getItem("flomo:aviso-dispensado:teste-acao"),
    ).toBe("1");
  });

  it("mostra o próximo aviso depois de dispensar o primeiro", async () => {
    const second = { ...notice, id: "teste-2", title: "Outra novidade" };
    render(
      <NoticeBanner
        notices={[{ ...notice, id: "teste-3" }, second]}
        dismissLabel="Dispensar aviso"
        slot="layout-notice"
      />,
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Dispensar aviso" }),
    );
    expect(await screen.findByText("Outra novidade")).toBeTruthy();
  });
});
