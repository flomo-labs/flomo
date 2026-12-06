// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CommentLabelsProvider,
  useCommentLabels,
} from "./comment-labels-context";
import type { CommentLabels } from "./labels";

afterEach(cleanup);

function Consumer() {
  return <p>{useCommentLabels().list.empty}</p>;
}

describe("CommentLabelsProvider", () => {
  it("entrega os textos a quem está abaixo", () => {
    const labels = { list: { empty: "Ninguém comentou" } } as CommentLabels;
    render(
      <CommentLabelsProvider labels={labels}>
        <Consumer />
      </CommentLabelsProvider>,
    );
    expect(screen.getByText("Ninguém comentou")).toBeTruthy();
  });

  it("sem o provider, falha com uma mensagem clara em vez de textos vazios", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Consumer />)).toThrow(/CommentLabelsProvider/);
    vi.restoreAllMocks();
  });
});
