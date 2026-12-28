// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  RatingRangeFilter,
  type RatingRangeFilterLabels,
} from "./rating-range-filter";

const labels: RatingRangeFilterLabels = {
  all: "Todas as notas",
  range: "De {min} a {max} estrelas",
  star: "{value} estrela",
  stars: "{value} estrelas",
  minThumb: "Nota mínima",
  maxThumb: "Nota máxima",
  clear: "Limpar",
  clearAria: "Limpar nota",
};

afterEach(cleanup);

describe("RatingRangeFilter", () => {
  it("sem faixa mostra todas as notas e não oferece Limpar", () => {
    render(<RatingRangeFilter labels={labels} onChange={vi.fn()} />);
    expect(screen.getByText("Todas as notas")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Limpar nota" })).toBeNull();
  });

  it("pelo teclado, muda um ponto de meia em meia estrela", async () => {
    const onChange = vi.fn();
    render(<RatingRangeFilter min="3" labels={labels} onChange={onChange} />);
    screen.getByRole("slider", { name: "Nota máxima" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(onChange).toHaveBeenCalledWith("3", "4.5");
    expect(screen.getByText("De 3 a 4,5 estrelas")).toBeTruthy();
  });

  it("o extremo sai como sem limite e Limpar tira os dois", async () => {
    const onChange = vi.fn();
    render(
      <RatingRangeFilter
        min="0.5"
        max="4"
        labels={labels}
        onChange={onChange}
      />,
    );
    screen.getByRole("slider", { name: "Nota mínima" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(onChange).toHaveBeenLastCalledWith(undefined, "4");
    await userEvent.click(screen.getByRole("button", { name: "Limpar nota" }));
    expect(onChange).toHaveBeenLastCalledWith(undefined, undefined);
  });
});
