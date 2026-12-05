// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WhatsNewEntry } from "@/content/whats-new";
import { WhatsNewDialog } from "./whats-new-dialog";

const entry: WhatsNewEntry = {
  version: "1.2.3",
  items: [
    { id: "a", kind: "new", title: "Novidade A", description: "Descrição A" },
    { id: "b", kind: "fix", title: "Ajuste B", description: "Descrição B" },
  ],
};

afterEach(cleanup);

describe("WhatsNewDialog", () => {
  it("abre sozinho, lista os itens e avisa ao fechar", async () => {
    const onClose = vi.fn();
    render(<WhatsNewDialog entry={entry} defaultOpen onClose={onClose} />);
    expect(
      screen.getByRole("dialog", { name: "O que há de novo" }),
    ).toBeTruthy();
    expect(screen.getByText("Novidade A")).toBeTruthy();
    expect(screen.getByText("Versão 1.2.3")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Entendi" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Esc fecha e avisa", async () => {
    const onClose = vi.fn();
    render(<WhatsNewDialog entry={entry} defaultOpen onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("pelo gatilho: começa fechado e abre ao clicar", async () => {
    render(<WhatsNewDialog entry={entry} triggerLabel="Ver novidades" />);
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(
      screen.getByRole("button", { name: "Ver novidades" }),
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
