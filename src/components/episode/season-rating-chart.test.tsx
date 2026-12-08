// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SeasonRatingChart } from "./season-rating-chart";

afterEach(cleanup);

const point = (n: number, stars: number | null) => ({
  id: `e${n}`,
  episodeNumber: n,
  stars,
  label: `Episódio ${n}`,
});

describe("SeasonRatingChart", () => {
  it("mostra um ponto linkado por episódio avaliado", () => {
    render(
      <SeasonRatingChart
        heading="Médias"
        ariaLabel="Gráfico"
        currentId="e2"
        points={[point(1, 4), point(2, 3.5), point(3, null), point(4, 5)]}
      />,
    );
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/episodio/e1",
      "/episodio/e2",
      "/episodio/e4",
    ]);
  });

  it("não renderiza com menos de dois episódios avaliados", () => {
    const { container } = render(
      <SeasonRatingChart
        heading="Médias"
        ariaLabel="Gráfico"
        currentId="e1"
        points={[point(1, 4), point(2, null)]}
      />,
    );
    expect(container.innerHTML).toBe("");
  });
});
