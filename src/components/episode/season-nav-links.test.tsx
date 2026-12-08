// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SeasonNavLinks } from "./season-nav-links";

afterEach(cleanup);

describe("SeasonNavLinks (#561)", () => {
  it("mostra anterior e próxima como links", () => {
    render(
      <SeasonNavLinks
        ariaLabel="Outras temporadas"
        previous={{ href: "/episodio/a", label: "Temporada 1" }}
        next={{ href: "/episodio/c", label: "Temporada 3" }}
      />,
    );
    expect(
      screen.getByRole("link", { name: "Temporada 1" }).getAttribute("href"),
    ).toBe("/episodio/a");
    expect(
      screen.getByRole("link", { name: "Temporada 3" }).getAttribute("href"),
    ).toBe("/episodio/c");
  });

  it("sem nenhuma das duas, não desenha nada", () => {
    const { container } = render(
      <SeasonNavLinks ariaLabel="x" previous={null} next={null} />,
    );
    expect(container.firstChild).toBeNull();
  });
});
