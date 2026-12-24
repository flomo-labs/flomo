// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QueuedIdea } from "@/domain/idea/ports";
import messages from "@/messages/pt-BR.json";
import { IdeaModeration } from "./idea-moderation";

const { review, reorder } = vi.hoisted(() => ({
  review: vi.fn(),
  reorder: vi.fn(),
}));
vi.mock("@/app/_ideas/actions", () => ({
  reviewIdeaAction: review,
  reorderIdeasAction: reorder,
  mergeIdeasAction: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function idea(
  id: string,
  title: string,
  status: QueuedIdea["status"],
): QueuedIdea {
  return {
    id,
    title,
    description: null,
    status,
    origin: "community",
    progress: null,
    voteCount: 0,
    authorHandle: "maria.teste",
    createdAt: new Date("2026-12-01T12:00:00Z"),
    statusChangedAt: new Date("2026-12-01T12:00:00Z"),
    shippedAt: null,
    declineReason: null,
    mergedInto: null,
    manualPosition: null,
  };
}

function setup() {
  render(
    <IdeaModeration
      pending={[idea("p1", "Modo offline", "pending_review")]}
      hasMorePending={false}
      published={[
        idea("a", "Listas", "open"),
        idea("b", "Calendário", "planned"),
      ]}
      labels={messages.moderacao.ideias}
    />,
  );
  return userEvent.setup();
}

// A tabela e os cartões do celular existem juntos no DOM: vale o primeiro.
const button = (name: string) => screen.getAllByRole("button", { name })[0]!;

beforeEach(() => {
  vi.clearAllMocks();
  review.mockResolvedValue({ ok: true, value: {} });
  reorder.mockResolvedValue({ ok: true, value: {} });
});
afterEach(cleanup);

describe("IdeaModeration", () => {
  it("publica uma ideia da fila", async () => {
    const user = setup();
    await user.click(button("Publicar «Modo offline»"));
    expect(review).toHaveBeenCalledWith({ id: "p1", status: "open" });
  });

  it("sobe uma ideia publicada", async () => {
    const user = setup();
    expect(button("Subir «Listas»")).toHaveProperty("disabled", true);
    await user.click(button("Subir «Calendário»"));
    expect(reorder).toHaveBeenCalledWith({ ids: ["b", "a"] });
  });

  it("recusar pede o motivo", async () => {
    const user = setup();
    await user.click(button("Mais ações para «Modo offline»"));
    await user.click(await screen.findByRole("menuitem", { name: "Recusar" }));
    const dialog = await screen.findByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: "Recusar" });
    expect(confirm).toHaveProperty("disabled", true);
    await user.type(within(dialog).getByLabelText("Motivo"), "Já existe");
    await user.click(confirm);
    expect(review).toHaveBeenCalledWith({
      id: "p1",
      status: "declined",
      reason: "Já existe",
    });
  });
});
