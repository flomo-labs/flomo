// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SeasonEpisodeList } from "./season-episode-list";

afterEach(cleanup);

const items = [
  { id: "a", episodeNumber: 1, name: "Um", runtime: "52 min", watched: true },
  { id: "b", episodeNumber: 2, name: "Dois", runtime: null, watched: false },
];

describe("SeasonEpisodeList (#561)", () => {
  it("destaca o atual e avisa os vistos aos leitores de tela", () => {
    render(
      <SeasonEpisodeList
        heading="Temporada 1 · 1 de 2 vistos"
        items={items}
        currentId="b"
        ariaLabel="Episódios"
        watchedLabel="Visto"
      />,
    );
    const links = screen.getAllByRole("link");
    expect(links[1].getAttribute("aria-current")).toBe("page");
    expect(links[1].className).toContain("bg-surface");
    expect(screen.getAllByText("Visto")).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "Temporada 1 · 1 de 2 vistos" }),
    ).toBeTruthy();
  });
});
