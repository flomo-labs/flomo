// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExportDataButton } from "./export-data-button";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function click() {
  render(<ExportDataButton />);
  await userEvent.click(
    screen.getByRole("button", { name: /baixar meus dados/i }),
  );
}

describe("botão de exportar os dados", () => {
  it("baixa o arquivo com o nome que o servidor mandou", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("zip", {
          headers: {
            "content-disposition": 'attachment; filename="flomo-dados.zip"',
          },
        }),
      ),
    );
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const clicked = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe("flomo-dados.zip");
      });

    await click();

    expect(clicked).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("mostra o motivo que o servidor devolveu", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { error: { message: "Muitas exportações seguidas." } },
            { status: 429 },
          ),
        ),
    );

    await click();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Muitas exportações seguidas.",
    );
  });
});
