// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PersonActions } from "./person-actions";
import type { RemoveFollowerLabels } from "./remove-follower-dialog";
import type { FollowToggleLabels } from "./use-follow-toggle";

const {
  follow,
  unfollow,
  removeFollowerAction,
  toastError,
  toastSuccess,
  push,
} = vi.hoisted(() => ({
  follow: vi.fn(),
  unfollow: vi.fn(),
  removeFollowerAction: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/app/_follow/actions", () => ({
  follow,
  unfollow,
  removeFollowerAction,
}));
vi.mock("sonner", () => ({
  toast: { error: toastError, success: toastSuccess },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const labels: FollowToggleLabels = {
  follow: "Seguir",
  followBack: "Seguir de volta",
  following: "Seguindo",
  requested: "Solicitado",
  followAria: "Seguir {name}",
  followBackAria: "Seguir {name} de volta",
  unfollowAria: "Deixar de seguir {name}",
  cancelAria: "Cancelar solicitação para {name}",
  nowFollowing: "Agora você segue {name}.",
  nowRequested: "Solicitação enviada para {name}.",
  unfollowed: "Você deixou de seguir {name}.",
  cancelled: "Solicitação para {name} cancelada.",
  failed: "Não foi possível concluir agora.",
  rateLimited: "Muitos pedidos para seguir. Tente mais tarde.",
  blocked: "Você bloqueou esta pessoa.",
  unfollowConfirmTitle: "Deixar de seguir {name}?",
  unfollowConfirmDescription: "Descrição",
  unfollowConfirm: "Deixar de seguir",
  unfollowCancel: "Cancelar",
};

const removeLabels: RemoveFollowerLabels = {
  menuItem: "Remover seguidor",
  confirmTitle: "Remover {name} dos seus seguidores?",
  confirmDescription: "{name} deixa de seguir você e não é avisado(a).",
  confirm: "Remover",
  cancel: "Cancelar",
  removed: "{name} não segue mais você.",
  failed: "Não foi possível concluir agora.",
};

const onRemoved = vi.fn();

function renderActions(withRemove: boolean) {
  render(
    <PersonActions
      profileId="p1"
      name="Ana"
      status="accepted"
      labels={labels}
      menuLabel="Mais opções para {name}"
      removeLabels={withRemove ? removeLabels : null}
      onRemoved={onRemoved}
    />,
  );
}

async function openMenu() {
  renderActions(true);
  await userEvent.click(
    screen.getByRole("button", { name: "Mais opções para Ana" }),
  );
}

describe("PersonActions", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it("deixa de seguir pelo botão da linha, com confirmação", async () => {
    unfollow.mockResolvedValue({ ok: true, value: {} });
    renderActions(false);
    await userEvent.click(
      screen.getByRole("button", { name: "Deixar de seguir Ana" }),
    );
    expect(unfollow).not.toHaveBeenCalled();
    await userEvent.click(
      await screen.findByRole("button", { name: "Deixar de seguir" }),
    );
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith("Você deixou de seguir Ana."),
    );
    expect(unfollow).toHaveBeenCalledWith({ profileId: "p1" });
  });

  it("não tem menu fora da lista de seguidores do dono", () => {
    renderActions(false);
    expect(
      screen.queryByRole("button", { name: "Mais opções para Ana" }),
    ).toBeNull();
  });

  it("pede confirmação e não remove ao cancelar", async () => {
    await openMenu();
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Remover seguidor" }),
    );
    expect(
      await screen.findByText("Remover Ana dos seus seguidores?"),
    ).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(removeFollowerAction).not.toHaveBeenCalled();
  });

  it("remove ao confirmar, avisa e tira a pessoa da lista", async () => {
    removeFollowerAction.mockResolvedValue({
      ok: true,
      value: { removed: true },
    });
    await openMenu();
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Remover seguidor" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Remover" }),
    );
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith("Ana não segue mais você."),
    );
    expect(removeFollowerAction).toHaveBeenCalledWith({ followerId: "p1" });
    expect(onRemoved).toHaveBeenCalled();
  });

  it("mostra o erro do servidor e não tira a pessoa da lista", async () => {
    removeFollowerAction.mockResolvedValue({
      ok: false,
      error: { code: "INVALID_INPUT", message: "Pessoa inválida." },
    });
    await openMenu();
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Remover seguidor" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Remover" }),
    );
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Pessoa inválida."),
    );
    expect(onRemoved).not.toHaveBeenCalled();
  });
});
