// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/pt-BR.json";
import { FeatureStateList } from "./feature-state-list";

const mocks = vi.hoisted(() => ({ setState: vi.fn(), send: vi.fn() }));
vi.mock("@/app/_early-access/actions", () => ({
  setFeatureState: mocks.setState,
}));
vi.mock("@/app/_notice-emails/actions", () => ({
  sendNoticeEmailBatch: mocks.send,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.setState.mockResolvedValue({ ok: true, value: {} });
  mocks.send.mockResolvedValue({
    ok: true,
    value: { sent: 2, failed: 0, remaining: 0 },
  });
});
afterEach(cleanup);

async function chooseAll() {
  render(
    <FeatureStateList
      features={[
        {
          key: "nova",
          name: "Nova",
          description: null,
          state: "early_access",
          since: null,
          days: null,
        },
      ]}
      memberCount={1}
      noticeEmails={[
        {
          id: "aviso",
          title: "Nova",
          feature: "nova",
          pending: 2,
          released: false,
        },
      ]}
      labels={messages.acessoAntecipado.admin}
    />,
  );
  const user = userEvent.setup();
  await user.click(screen.getAllByRole("combobox")[0]);
  await user.click(await screen.findByRole("option", { name: "Para todos" }));
  return { user, dialog: within(await screen.findByRole("dialog")) };
}

describe("liberar funcionalidade com aviso por e-mail", () => {
  it("cancelar não muda o estado nem envia", async () => {
    const { user, dialog } = await chooseAll();
    await user.click(dialog.getByRole("button", { name: "Cancelar" }));
    expect(mocks.setState).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("confirmar libera e depois envia", async () => {
    const { user, dialog } = await chooseAll();
    await user.click(dialog.getByRole("button", { name: "Liberar e enviar" }));
    await vi.waitFor(() => expect(mocks.send).toHaveBeenCalledOnce());
    expect(mocks.setState).toHaveBeenCalledWith({ key: "nova", state: "all" });
    expect(mocks.send).toHaveBeenCalledWith({ noticeId: "aviso" });
  });
});
