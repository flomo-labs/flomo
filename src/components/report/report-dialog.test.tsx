// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReportDialog } from "./report-dialog";
import { reportLabelsFixture } from "./report-labels.fixture";

const { reportContent, push, success, error } = vi.hoisted(() => ({
  reportContent: vi.fn(),
  push: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("@/app/_report/actions", () => ({ reportContent }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("sonner", () => ({ toast: { success, error } }));

const ID = "33333333-3333-4333-8333-333333333333";

function setup() {
  const onOpenChange = vi.fn();
  render(
    <ReportDialog
      open
      onOpenChange={onOpenChange}
      targetType="comment"
      targetId={ID}
      name="Maria"
      labels={reportLabelsFixture}
    />,
  );
  return { onOpenChange, user: userEvent.setup() };
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("ReportDialog", () => {
  it("só envia depois de escolher o motivo", async () => {
    setup();
    const send = screen.getByRole("button", { name: "Enviar denúncia" });
    expect(send.hasAttribute("disabled")).toBe(true);
  });

  it("envia motivo e texto e avisa que foi enviada", async () => {
    reportContent.mockResolvedValue({ ok: true, value: {} });
    const { user, onOpenChange } = setup();
    await user.click(screen.getByRole("radio", { name: "Spam" }));
    await user.type(
      screen.getByLabelText("Conte o que aconteceu"),
      "propaganda",
    );
    await user.click(screen.getByRole("button", { name: "Enviar denúncia" }));
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Denúncia enviada."),
    );
    expect(reportContent).toHaveBeenCalledWith({
      targetType: "comment",
      targetId: ID,
      reason: "spam",
      details: "propaganda",
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("limite excedido mostra a mensagem e mantém o diálogo aberto", async () => {
    reportContent.mockResolvedValue({
      ok: false,
      error: { code: "RATE_LIMITED", message: "x" },
    });
    const { user, onOpenChange } = setup();
    await user.click(screen.getByRole("radio", { name: "Outro" }));
    await user.click(screen.getByRole("button", { name: "Enviar denúncia" }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith("Muitas denúncias."),
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("alvo não encontrado dá a mesma mensagem genérica de falha", async () => {
    reportContent.mockResolvedValue({
      ok: false,
      error: { code: "TARGET_NOT_FOUND", message: "x" },
    });
    const { user } = setup();
    await user.click(screen.getByRole("radio", { name: "Ódio" }));
    await user.click(screen.getByRole("button", { name: "Enviar denúncia" }));
    await waitFor(() => expect(error).toHaveBeenCalledWith("Falhou."));
  });

  it("conta suspensa mostra a mensagem do servidor", async () => {
    reportContent.mockResolvedValue({
      ok: false,
      error: {
        code: "ACCOUNT_RESTRICTED",
        message: "Sua conta está suspensa até 20/12/2026, 12:00.",
      },
    });
    const { user } = setup();
    await user.click(screen.getByRole("radio", { name: "Spam" }));
    await user.click(screen.getByRole("button", { name: "Enviar denúncia" }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        "Sua conta está suspensa até 20/12/2026, 12:00.",
        expect.anything(),
      ),
    );
  });

  it("visitante vai para o login", async () => {
    reportContent.mockResolvedValue({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "x" },
    });
    const { user } = setup();
    await user.click(screen.getByRole("radio", { name: "Spam" }));
    await user.click(screen.getByRole("button", { name: "Enviar denúncia" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/entrar"));
  });
});
