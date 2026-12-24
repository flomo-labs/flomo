// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/pt-BR.json";
import { AccountSanctions } from "./account-sanctions";

const { find, history } = vi.hoisted(() => ({
  find: vi.fn(),
  history: vi.fn(),
}));
vi.mock("@/app/_moderation/actions", () => ({
  findAccountToSanction: find,
  loadUserSanctionHistory: history,
  sanctionUser: vi.fn(),
  liftUserSanction: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const account = {
  userId: "33333333-3333-4333-8333-333333333333",
  handle: "maria.teste",
  displayName: "Maria",
  avatarUrl: null,
  restriction: { kind: "banned" as const, endsAt: null },
};

function setup(props: { canBan?: boolean; hasMore?: boolean } = {}) {
  render(
    <AccountSanctions
      accounts={[]}
      page={1}
      hasMore={props.hasMore ?? false}
      canBan={props.canBan ?? false}
      labels={messages.moderacao.contas}
      sanctionLabels={messages.moderacao.sancoes}
    />,
  );
  return userEvent.setup();
}

async function search(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Nome de usuário"), "maria.teste");
  await user.click(screen.getByRole("button", { name: "Buscar" }));
}

beforeEach(() => {
  vi.clearAllMocks();
  history.mockResolvedValue([]);
});
afterEach(cleanup);

describe("AccountSanctions", () => {
  it("abre as sanções da conta encontrada, sem banimento para quem não é admin", async () => {
    find.mockResolvedValue({ ok: true, value: { account } });
    const user = setup();
    await search(user);
    expect(await screen.findByText("Banida")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Abrir sanções de Maria" }),
    );
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText("Sanção para Maria")).toBeTruthy();
    expect(dialog.getByRole("button", { name: "Suspender" })).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Banir" })).toBeNull();
    expect(history).toHaveBeenCalledWith(account.userId);
  });

  it("mostra no campo que a pessoa não foi encontrada", async () => {
    find.mockResolvedValue({
      ok: false,
      error: { code: "NOT_FOUND", message: "Pessoa não encontrada." },
    });
    const user = setup();
    await search(user);
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Pessoa não encontrada.",
    );
  });

  it("só oferece a próxima página quando há mais contas", () => {
    setup({ hasMore: true });
    expect(
      screen.getByRole("button", { name: "Próxima" }).getAttribute("href"),
    ).toBe("/admin/contas?pagina=2");
  });
});
