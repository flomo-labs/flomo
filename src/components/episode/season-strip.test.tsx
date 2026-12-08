// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SeasonStrip } from "./season-strip";

afterEach(cleanup);

const items = [1, 2, 3].map((n) => ({
  id: `ep-${n}`,
  label: `Episódio ${n}: Nome ${n}`,
  watched: n === 1,
}));

describe("SeasonStrip (#561)", () => {
  it("um link por episódio e só o atual com aria-current", () => {
    render(
      <SeasonStrip items={items} currentId="ep-2" ariaLabel="Episódios" />,
    );
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(3);
    expect(links[1].getAttribute("aria-current")).toBe("page");
    expect(links[0].getAttribute("aria-current")).toBeNull();
    expect(links[2].getAttribute("href")).toBe("/episodio/ep-3");
  });

  it("visto, atual e por ver têm aparências diferentes", () => {
    render(
      <SeasonStrip items={items} currentId="ep-2" ariaLabel="Episódios" />,
    );
    const bars = screen
      .getAllByRole("link")
      .map((l) => l.firstElementChild?.className ?? "");
    expect(bars[0]).toContain("bg-primary");
    expect(bars[1]).toContain("h-2.5");
    expect(bars[2]).toContain("bg-surface-raised");
  });

  it("alvo de toque de 44px com pointer-coarse", () => {
    render(
      <SeasonStrip items={items} currentId="ep-1" ariaLabel="Episódios" />,
    );
    expect(screen.getAllByRole("link")[0].className).toContain(
      "pointer-coarse:h-touch",
    );
  });
});
