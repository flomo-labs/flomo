// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ImportServiceList } from "./import-service-list";

describe("ImportServiceList", () => {
  it("cada linha mostra a situação e leva à tela do serviço", () => {
    render(
      <ImportServiceList
        states={{
          tvtime: { kind: "imported", at: new Date(2026, 11, 5, 12) },
          letterboxd: { kind: "pending" },
          suitetv: { kind: "running" },
          bingers: { kind: "never" },
        }}
      />,
    );
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/configuracoes/importar/tvtime",
      "/configuracoes/importar/letterboxd",
      "/configuracoes/importar/suitetv",
      "/configuracoes/importar/bingers",
    ]);
    expect(links[0].textContent).toContain("Importado em ");
    expect(links[0].querySelector("time")?.dateTime).toBe("2026-12-05");
    expect(links[1].textContent).toContain("Importação com pendências");
    expect(links[2].textContent).toContain("Importando agora");
    expect(links[3].textContent).toContain("Nunca importado");
  });
});
