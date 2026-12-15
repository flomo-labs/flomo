// @vitest-environment jsdom
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClearHistoryDialog } from "./clear-history-dialog";

const clearOwnHistory = vi.hoisted(() => vi.fn());
const fail = vi.hoisted(() => ({ on: false }));
vi.mock("./actions", () => ({
  clearOwnHistory: (...args: unknown[]) => {
    if (fail.on)
      return (async () => {
        throw new Error("db");
      })();
    return clearOwnHistory(...args);
  },
  deleteOwnAccount: vi.fn(),
}));
vi.mock("../_auth/actions", () => ({
  reauthenticateWithGoogle: vi.fn(),
  reauthenticateWithPassword: vi.fn(),
}));

beforeEach(() => {
  clearOwnHistory.mockReset();
  fail.on = false;
});
afterEach(cleanup);

async function openDialog() {
  const user = userEvent.setup();
  render(
    <ClearHistoryDialog
      methods={["email"]}
      returnPath="/configuracoes/conta"
    />,
  );
  await user.click(
    screen.getByRole("button", { name: "Apagar meu histórico" }),
  );
  return user;
}

describe("ClearHistoryDialog (#878)", () => {
  it("lista o que será apagado e o que continua, com Cancelar em foco", async () => {
    await openDialog();
    expect(screen.getByText("Será apagado")).toBeTruthy();
    expect(screen.getByText("Continua")).toBeTruthy();
    expect(screen.getByText("Suas notas")).toBeTruthy();
    expect(screen.getByText("Seus bloqueios")).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Cancelar" }),
      ),
    );
  });

  it("mostra as quantidades depois de apagar", async () => {
    clearOwnHistory.mockResolvedValue({
      cleared: {
        titles: 1,
        watched: 12,
        ratings: 0,
        reactions: 2,
        characterVotes: 1,
        imports: 3,
      },
    });
    const user = await openDialog();
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Apagar meu histórico",
      }),
    );
    expect(
      await screen.findByText(/1 título, 12 registros assistidos/),
    ).toBeTruthy();
  });

  it("pede nova entrada quando a entrada é antiga", async () => {
    clearOwnHistory.mockResolvedValue({
      error: { code: "REAUTH_REQUIRED", message: "x" },
    });
    const user = await openDialog();
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Apagar meu histórico",
      }),
    );
    expect(await screen.findByText("Confirme sua senha")).toBeTruthy();
  });

  it("mostra mensagem quando a ação lança exceção", async () => {
    fail.on = true;
    const user = await openDialog();
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Apagar meu histórico",
      }),
    );
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
