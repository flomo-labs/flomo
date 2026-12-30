// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TitleHero } from "./title-hero";

function renderHero(backdropPath: string | null) {
  return render(
    <TitleHero
      title="Série de teste"
      facts="Série · 2026"
      genres={["Drama"]}
      posterPath={null}
      posterAlt="Pôster"
      backdropPath={backdropPath}
      topLeft={null}
    />,
  );
}

describe("TitleHero", () => {
  afterEach(cleanup);

  it("mostra o quadro em w780 e troca para w1280 no desktop", () => {
    const { container } = renderHero("/quadro.jpg");

    const image = container.querySelector("picture img");
    expect(image?.getAttribute("src")).toBe(
      "https://image.tmdb.org/t/p/w780/quadro.jpg",
    );
    expect(image?.getAttribute("alt")).toBe("");
    expect(image?.getAttribute("fetchpriority")).toBe("high");
    const source = container.querySelector("picture source");
    expect(source?.getAttribute("media")).toBe("(min-width: 1024px)");
    expect(source?.getAttribute("srcset")).toBe(
      "https://image.tmdb.org/t/p/w1280/quadro.jpg",
    );
  });

  it.each([null, "caminho inválido"])(
    "sem quadro utilizável (%s) não desenha imagem",
    (backdropPath) => {
      const { container } = renderHero(backdropPath);

      expect(container.querySelector("picture")).toBeNull();
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        "Série de teste",
      );
    },
  );
});
