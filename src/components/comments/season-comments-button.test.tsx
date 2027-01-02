// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import {
  TitleTabsControl,
  TitleTabsProvider,
} from "@/components/catalog/title-tabs";
import {
  CommentsTargetProvider,
  useCommentsTarget,
} from "./comments-target-context";
import { SeasonCommentsButton } from "./season-comments-button";

afterEach(cleanup);

function Target() {
  return <p>alvo:{useCommentsTarget().target.seasonId ?? "série"}</p>;
}

describe("balão de comentários da temporada", () => {
  it("leva à aba Comentários na temporada", async () => {
    const user = userEvent.setup();
    render(
      <TitleTabsProvider>
        <CommentsTargetProvider>
          <TitleTabsControl
            ariaLabel="Abas"
            labels={{ episodios: "Episódios", comentarios: "Comentários" }}
          />
          <SeasonCommentsButton
            seasonId="t2"
            count={9}
            ariaLabel="Comentários da temporada 2"
          />
          <Target />
        </CommentsTargetProvider>
      </TitleTabsProvider>,
    );
    await user.click(
      screen.getByRole("button", { name: "Comentários da temporada 2" }),
    );
    expect(screen.getByText("alvo:t2")).toBeTruthy();
    expect(
      screen.getByRole("tab", { name: "Comentários" }).getAttribute(
        "aria-selected",
      ),
    ).toBe("true");
  });
});
