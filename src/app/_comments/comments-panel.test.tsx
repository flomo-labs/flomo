// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CommentsPanelProvider,
  useCommentsPanel,
} from "@/components/comments/comments-panel-context";
import { CommentsPanel } from "./comments-panel";
import type { CommentLabels } from "./labels";

const { loadTitleComments } = vi.hoisted(() => ({
  loadTitleComments: vi.fn(),
}));
vi.mock("@/app/_comments/actions", () => ({ loadTitleComments }));
vi.mock("./actions", () => ({ loadTitleComments }));
vi.mock("@/app/_report/actions", () => ({ reportContent: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeEach(() => {
  loadTitleComments.mockReset();
  loadTitleComments.mockResolvedValue({
    ok: true,
    value: { items: [], next: null },
  });
  // Desktop.
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const labels = {
  form: { body: "Seu comentário", counter: "{count} / {max}" },
  item: {},
  list: { empty: "Ninguém comentou ainda." },
} as unknown as CommentLabels;

function Open({ seasonId }: { seasonId: string }) {
  const { open } = useCommentsPanel();
  return <button onClick={() => open({ seasonId })}>abrir</button>;
}

describe("CommentsPanel: temporada não terminada", () => {
  it("só pede os comentários depois de a pessoa confirmar", async () => {
    const user = userEvent.setup();
    render(
      <CommentsPanelProvider>
        <Open seasonId="t2" />
        <CommentsPanel
          titleId="titulo"
          scopes={[
            {
              seasonId: null,
              name: "Série",
              countLabel: "12 comentários",
              unfinished: null,
            },
            {
              seasonId: "t2",
              name: "Temporada 2",
              countLabel: "9 comentários",
              unfinished: {
                title: "Você ainda não terminou: Temporada 2",
              },
            },
          ]}
          own={[]}
          me={{ handle: null, displayName: null, avatarUrl: null }}
          labels={{
            title: "Comentários",
            close: "Fechar comentários",
            scope: "Comentários de",
            unfinishedHint: "Os comentários podem ter spoilers.",
            reveal: "Mostrar comentários",
          }}
          commentLabels={labels}
        />
      </CommentsPanelProvider>,
    );
    await user.click(screen.getByRole("button", { name: "abrir" }));
    expect(
      screen.getByText("Você ainda não terminou: Temporada 2"),
    ).toBeTruthy();
    expect(loadTitleComments).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", { name: "Mostrar comentários" }),
    );
    expect(await screen.findByText("Ninguém comentou ainda.")).toBeTruthy();
    expect(loadTitleComments).toHaveBeenCalledWith(
      expect.objectContaining({ seasonId: "t2" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Fechar comentários" }),
    );
    expect(screen.queryByRole("complementary")).toBeNull();
  });
});
