// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StarRating } from "./star-rating";

afterEach(cleanup);

const labels = {
  group: "Sua nota",
  options: Array.from({ length: 10 }, (_, i) => `nota ${i + 1}`),
};

describe("StarRating onReselect (#561)", () => {
  it("tocar na nota marcada chama onReselect; outra nota chama onChange", async () => {
    const onChange = vi.fn();
    const onReselect = vi.fn();
    render(
      <StarRating
        value={8}
        labels={labels}
        onChange={onChange}
        onReselect={onReselect}
      />,
    );
    await userEvent.click(screen.getByRole("radio", { name: "nota 8" }));
    expect(onReselect).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("radio", { name: "nota 6" }));
    expect(onChange).toHaveBeenCalledWith(6);
  });
});
