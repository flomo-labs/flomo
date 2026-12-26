// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RewatchEntryCard } from "./rewatch-entry-card";

const labels = {
  title: "REWATCH 2026",
  note: "Seu ano está pronto. Até 10 de janeiro.",
  action: "Ver agora",
  dismiss: "Dispensar aviso",
};

describe("RewatchEntryCard", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it("leva ao Rewatch e some ao dispensar, lembrando o ano", async () => {
    render(<RewatchEntryCard year={2026} labels={labels} />);
    expect(
      screen.getByRole("button", { name: "Ver agora" }).getAttribute("href"),
    ).toBe("/rewatch");
    await userEvent.click(
      screen.getByRole("button", { name: "Dispensar aviso" }),
    );
    expect(screen.queryByText("Ver agora")).toBeNull();
    expect(
      window.localStorage.getItem("flomo:aviso-dispensado:rewatch-2026"),
    ).toBe("1");
  });
});
