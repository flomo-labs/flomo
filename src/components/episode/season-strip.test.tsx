// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SeasonStrip } from "./season-strip";

// O jsdom não tem ResizeObserver (usado pela faixa que rola).
beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(cleanup);

const items = [1, 2, 3].map((n) => ({
  id: `ep-${n}`,
  episodeNumber: n,
  label: `Episódio ${n}: Nome ${n}`,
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

  it("cada link tem nome acessível e alvo de toque de 44px", () => {
    render(
      <SeasonStrip items={items} currentId="ep-1" ariaLabel="Episódios" />,
    );
    const link = screen.getByRole("link", { name: "Episódio 3: Nome 3" });
    expect(link.className).toContain("size-touch");
  });
});
