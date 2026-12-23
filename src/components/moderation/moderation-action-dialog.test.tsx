// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/pt-BR.json";
import { ModerationActionDialog } from "./moderation-action-dialog";

const { clear } = vi.hoisted(() => ({ clear: vi.fn() }));
vi.mock("@/app/_moderation/actions", () => ({
  moderateProfile: clear,
  moderateReport: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  clear.mockResolvedValue({ ok: true, value: { avatarFileKept: false } });
});
afterEach(cleanup);

describe("limpar perfil denunciado", () => {
  it("só confirma com campo marcado e motivo, e envia o que foi marcado", async () => {
    const onClose = vi.fn();
    render(
      <ModerationActionDialog
        reportId="r1"
        action="clear_profile"
        fields={["bio", "avatar"]}
        onClose={onClose}
        labels={messages.moderacao.fila}
      />,
    );
    const user = userEvent.setup();
    const dialog = within(screen.getByRole("dialog"));
    const confirm = dialog.getByRole("button", { name: "Confirmar" });
    expect(dialog.getAllByRole("checkbox")).toHaveLength(2);

    await user.type(dialog.getByLabelText("Motivo"), "ofensivo");
    expect(confirm).toHaveProperty("disabled", true);
    await user.click(dialog.getByRole("checkbox", { name: "Bio" }));
    await user.click(confirm);

    expect(clear).toHaveBeenCalledWith({
      reportId: "r1",
      fields: ["bio"],
      reason: "ofensivo",
    });
    expect(onClose).toHaveBeenCalled();
  });
});
