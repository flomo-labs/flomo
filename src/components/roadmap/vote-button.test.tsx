// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/pt-BR.json";
import { VoteButton } from "./vote-button";

afterEach(cleanup);

const labels = messages.emBreve;

describe("VoteButton (#266)", () => {
  it("marca aria-pressed e troca o nome conforme o voto", async () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <VoteButton
        title="Modo escuro"
        voted={false}
        count={3}
        onToggle={onToggle}
        labels={labels}
      />,
    );
    const button = screen.getByRole("button", {
      name: "Votar em «Modo escuro». 3 votos",
    });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(button);
    expect(onToggle).toHaveBeenCalledTimes(1);

    rerender(
      <VoteButton
        title="Modo escuro"
        voted
        count={4}
        onToggle={onToggle}
        labels={labels}
      />,
    );
    expect(
      screen
        .getByRole("button", {
          name: "Remover o voto de «Modo escuro». 4 votos",
        })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("ideia fechada mostra só o número, sem botão", () => {
    render(
      <VoteButton
        title="Modo escuro"
        voted={false}
        count={9}
        closed
        onToggle={() => {}}
        labels={labels}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain(
      "9 votos",
    );
    expect(screen.getByText("9 votos")).toBeTruthy();
  });
});
