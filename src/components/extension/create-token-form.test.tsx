// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/pt-BR.json";
import { CreateTokenForm } from "./create-token-form";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/app/_extension/actions", () => ({ createToken: create }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const labels = messages.extensao;

afterEach(() => {
  cleanup();
  create.mockReset();
});

async function submit(name: string) {
  const user = userEvent.setup();
  render(<CreateTokenForm labels={labels} />);
  await user.type(screen.getByLabelText(labels.nameLabel), name);
  await user.click(screen.getByRole("button", { name: labels.create }));
  return user;
}

describe("CreateTokenForm", () => {
  it("mostra o token uma vez e o apaga ao concluir", async () => {
    create.mockResolvedValue({
      ok: true,
      value: { id: "1", token: "flomo_ext_abc" },
    });
    const user = await submit("Notebook");
    expect(await screen.findByText("flomo_ext_abc")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: labels.done }));
    await waitFor(() => expect(screen.queryByText("flomo_ext_abc")).toBeNull());
    expect(create).toHaveBeenCalledWith({ name: "Notebook" });
  });

  it("mostra o erro e não abre o diálogo quando a ação recusa", async () => {
    create.mockResolvedValue({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Sua sessão expirou." },
    });
    await submit("Notebook");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Sua sessão expirou.",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
