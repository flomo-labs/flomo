// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import {
  CommentsPanelProvider,
  useCommentsPanel,
} from "./comments-panel-context";
import { CommentsPreview } from "./comments-preview";
import { SeasonCommentsButton } from "./season-comments-button";

afterEach(cleanup);

function Target() {
  const { target } = useCommentsPanel();
  return <p>{target ? `aberto:${target.seasonId}` : "fechado"}</p>;
}

describe("quem abre o painel de comentários", () => {
  it("a prévia abre na série e o balão abre na temporada", async () => {
    const user = userEvent.setup();
    render(
      <CommentsPanelProvider>
        <CommentsPreview
          total={34}
          items={[]}
          labels={{
            title: "Comentários",
            seeAll: "Ver todos",
            openAll: "Ver todos os comentários",
          }}
        />
        <SeasonCommentsButton
          seasonId="t2"
          count={9}
          ariaLabel="Comentários: Temporada 2"
        />
        <Target />
      </CommentsPanelProvider>,
    );
    expect(screen.getByText("fechado")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Comentários: Temporada 2" }),
    );
    expect(screen.getByText("aberto:t2")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Ver todos os comentários" }),
    );
    expect(screen.getByText("aberto:null")).toBeTruthy();
  });
});
