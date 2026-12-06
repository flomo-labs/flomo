// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ShelfSection } from "./shelf-section";

afterEach(cleanup);

function renderSection() {
  return render(
    <ShelfSection
      id="trending"
      title="Em alta"
      expandLabel="mostrar a lista inteira"
      collapseLabel="mostrar menos"
    >
      <ol />
    </ShelfSection>,
  );
}

describe("ShelfSection", () => {
  it("começa recolhida e o título abre e recolhe a lista", async () => {
    const { container } = renderSection();
    const root = container.firstElementChild as HTMLElement;
    const toggle = screen.getByRole("button", {
      name: "Em alta: mostrar a lista inteira",
    });
    expect(root.dataset.collapsed).toBe("true");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    await userEvent.click(toggle);
    expect(root.dataset.collapsed).toBeUndefined();
    expect(
      screen
        .getByRole("button", { name: "Em alta: mostrar menos" })
        .getAttribute("aria-expanded"),
    ).toBe("true");

    await userEvent.click(screen.getByRole("button"));
    expect(root.dataset.collapsed).toBe("true");
  });
});
