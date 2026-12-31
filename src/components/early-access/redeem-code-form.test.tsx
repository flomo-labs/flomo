// @vitest-environment jsdom
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/pt-BR.json";
import { RedeemCodeForm } from "./redeem-code-form";

const { redeem } = vi.hoisted(() => ({ redeem: vi.fn() }));
vi.mock("@/app/_early-access/actions", () => ({ redeemInviteCode: redeem }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const labels = messages.acessoAntecipado.me;

afterEach(() => {
  cleanup();
  redeem.mockReset();
});

describe("RedeemCodeForm", () => {
  it("mostra a mesma mensagem genérica para qualquer código recusado", async () => {
    redeem.mockResolvedValue({
      ok: false,
      error: { code: "INVALID_CODE", message: "Código inválido." },
    });
    const user = userEvent.setup();
    render(<RedeemCodeForm labels={labels} />);
    await user.type(
      screen.getByLabelText(labels.redeemLabel),
      "abcd-efgh-2345",
    );
    await user.click(screen.getByRole("button", { name: labels.redeemButton }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      labels.invalidCode,
    );
    expect(redeem).toHaveBeenCalledWith({ code: "abcd-efgh-2345" });
  });

  it("avisa do limite de tentativas", async () => {
    redeem.mockResolvedValue({
      ok: false,
      error: { code: "RATE_LIMITED", message: "x" },
    });
    const user = userEvent.setup();
    render(<RedeemCodeForm labels={labels} />);
    await user.type(screen.getByLabelText(labels.redeemLabel), "ABCDEFGH2345");
    await user.click(screen.getByRole("button", { name: labels.redeemButton }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      RATE_LIMITED_MESSAGE,
    );
  });
});
