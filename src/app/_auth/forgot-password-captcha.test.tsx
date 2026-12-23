// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ForgotPasswordForm } from "./forgot-password-form";

const widget = vi.hoisted(() => ({
  reset: vi.fn(),
  succeed: (() => {}) as (token: string) => void,
}));

vi.mock("@marsidev/react-turnstile", async () => {
  const { useImperativeHandle } = await import("react");
  return {
    Turnstile: ({
      ref,
      onSuccess,
    }: {
      ref: React.Ref<unknown>;
      onSuccess: (token: string) => void;
    }) => {
      useImperativeHandle(ref, () => ({ reset: widget.reset }));
      widget.succeed = onSuccess;
      return null;
    },
  };
});

const request = vi.hoisted(() => vi.fn());
vi.mock("./actions", () => ({ requestPasswordReset: request }));

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "chave-do-site");
  request.mockReset().mockResolvedValue({ error: "CAPTCHA_FAILED" });
  widget.reset.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

it("só envia com o token e pede outro depois da resposta (#338)", async () => {
  render(<ForgotPasswordForm />);
  fireEvent.change(screen.getByLabelText("E-mail"), {
    target: { value: "a@b.com" },
  });
  const send = screen.getByRole("button", { name: "Enviar link" });

  await act(async () => fireEvent.click(send));
  expect(request).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain(
    "Aguarde a verificação",
  );

  act(() => widget.succeed("token-1"));
  widget.reset.mockClear();
  await act(async () => fireEvent.click(send));
  const data = request.mock.calls[0]?.[1] as FormData;
  expect(data.get("captchaToken")).toBe("token-1");
  expect(widget.reset).toHaveBeenCalled();
});
