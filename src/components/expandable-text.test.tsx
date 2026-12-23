// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ExpandableText } from "./expandable-text";

afterEach(cleanup);

const labels = { moreLabel: "Ver mais", lessLabel: "Ver menos" };

describe("ExpandableText (#928)", () => {
  it("texto curto não mostra o botão", () => {
    render(<ExpandableText text="Curto." {...labels} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("texto longo limita a 4 linhas e expande", async () => {
    const text = "palavra ".repeat(60);
    render(<ExpandableText text={text} {...labels} />);
    const button = screen.getByRole("button", { name: "Ver mais" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelector("p")?.className).toContain("line-clamp-4");
    await userEvent.click(button);
    expect(
      screen
        .getByRole("button", { name: "Ver menos" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    expect(document.querySelector("p")?.className).not.toContain(
      "line-clamp-4",
    );
  });
});
