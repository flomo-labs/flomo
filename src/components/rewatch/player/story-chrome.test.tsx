// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StoryChrome } from "./story-chrome";

describe("StoryChrome", () => {
  afterEach(cleanup);

  // O motor enche as barras por `transform`. Uma classe `translate-*` se soma a
  // ela e a barra nunca entra na trilha.
  it("desenha uma barra por story, sem a propriedade `translate`", () => {
    const { container } = render(
      <StoryChrome tone="plum" count={3} title="REWATCH" paused={false} />,
    );
    const bars = container.querySelectorAll("[data-bar]");
    expect(bars).toHaveLength(3);
    for (const bar of bars) expect(bar.className).not.toContain("translate-");
  });
});
