// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TitleTabsProvider } from "@/components/catalog/title-tabs";
import {
  CommentsTargetProvider,
  useCommentsTarget,
} from "@/components/comments/comments-target-context";
import { CommentsTab } from "./comments-tab";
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
});
afterEach(cleanup);

const labels = {
  form: { body: "Seu comentário", counter: "{count} / {max}" },
  item: {},
  list: { empty: "Ninguém comentou ainda." },
} as unknown as CommentLabels;

function Open({ seasonId }: { seasonId: string }) {
  const { open } = useCommentsTarget();
  return <button onClick={() => open({ seasonId })}>abrir</button>;
}

describe("CommentsTab: temporada não terminada", () => {
  it("só pede os comentários depois de a pessoa confirmar", async () => {
    const user = userEvent.setup();
    render(
      <TitleTabsProvider>
      <CommentsTargetProvider>
        <Open seasonId="t2" />
        <CommentsTab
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
            scope: "Comentários de",
            unfinishedHint: "Os comentários podem ter spoilers.",
            reveal: "Mostrar comentários",
          }}
          commentLabels={labels}
        />
      </CommentsTargetProvider>
      </TitleTabsProvider>,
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
  });
});
