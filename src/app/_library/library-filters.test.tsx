// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import Link from "next/link";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LibraryFilters } from "./library-filters";

const paths = { all: "/biblioteca", tv: "/biblioteca/series" } as const;

function setup() {
  return render(
    <LibraryFilters
      views={["grouped"] as const}
      types={["all", "tv"] as const}
      initialType="all"
      typePaths={paths}
      lists={{
        "grouped:all": <Link href="/biblioteca/series">Séries</Link>,
        "grouped:tv": <p>só séries</p>,
      }}
      labels={{
        views: "Visão",
        view: { grouped: "Por situação" },
        types: "Tipo",
        type: { all: "Tudo", tv: "Séries" },
      }}
    />,
  );
}

describe("LibraryFilters", () => {
  afterEach(() => vi.restoreAllMocks());

  it("o link do título de seção troca o tipo, mesmo depois de voltar a Tudo", () => {
    const replace = vi.spyOn(window.history, "replaceState");
    setup();
    for (let i = 0; i < 2; i++) {
      fireEvent.click(screen.getByRole("link", { name: "Séries" }));
      expect(screen.getByText("só séries")).toBeTruthy();
      fireEvent.click(screen.getByRole("tab", { name: "Tudo" }));
      expect(screen.queryByText("só séries")).toBeNull();
    }
    expect(replace).toHaveBeenCalledWith(null, "", "/biblioteca/series");
  });
});
