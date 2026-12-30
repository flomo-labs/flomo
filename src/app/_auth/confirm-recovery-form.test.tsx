// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { confirmRecovery } = vi.hoisted(() => ({ confirmRecovery: vi.fn() }));
vi.mock("./actions", () => ({ confirmRecovery }));

import { ConfirmRecoveryForm } from "./confirm-recovery-form";

afterEach(cleanup);

describe("ConfirmRecoveryForm", () => {
  it("só usa o token quando a pessoa continua", () => {
    render(<ConfirmRecoveryForm tokenHash="abc" />);
    expect(screen.getByRole("button", { name: "Continuar" })).toBeTruthy();
    expect(confirmRecovery).not.toHaveBeenCalled();
    expect(screen.queryByText(/Este navegador/)).toBeNull();
  });

  it("avisa quando há outra conta aberta", () => {
    render(<ConfirmRecoveryForm tokenHash="abc" currentEmail="a@b.com" />);
    expect(screen.getByText("a@b.com")).toBeTruthy();
  });
});
