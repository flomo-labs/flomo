// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LibraryItem } from "@/domain/library/ports";
import messages from "@/messages/pt-BR.json";
import { LibraryBrowser } from "./library-browser";
import type { LibraryContent } from "./library-content";
import type { LibraryCount } from "./library-view";
import type { InitialLibraryContent } from "./use-library-content";

const load = vi.hoisted(() => vi.fn());
vi.mock("./browse-actions", () => ({ loadLibraryContent: load }));

// Como no Next, `pushState` e `replaceState` atualizam os hooks de URL.
const url = vi.hoisted(() => ({ listeners: new Set<() => void>() }));
function useLocation<T>(read: () => T): T {
  return useSyncExternalStore((listener) => {
    url.listeners.add(listener);
    return () => url.listeners.delete(listener);
  }, read);
}
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => useLocation(() => window.location.pathname),
  useSearchParams: () =>
    new URLSearchParams(useLocation(() => window.location.search)),
}));

function item(n: number): LibraryItem {
  return {
    titleId: `id-${n}`,
    mediaType: "tv",
    title: `Título ${n}`,
    posterPath: null,
    status: "watching",
    progress: null,
    seriesEnded: false,
  } as LibraryItem;
}

function page(from: number, to: number, nextCursor: string | null) {
  const items = [];
  for (let n = from; n <= to; n++) items.push(item(n));
  return {
    kind: "page",
    items,
    nextCursor,
    counts: COUNTS,
  } satisfies LibraryContent;
}

const COUNTS: LibraryCount[] = [
  { mediaType: "tv", status: "watching", total: 30 },
  { mediaType: "tv", status: "paused", total: 2 },
  { mediaType: "movie", status: "watchlist", total: 4 },
];

// A tela como abre: "Por situação", na primeira situação com título.
const overview: InitialLibraryContent<LibraryItem> = {
  filters: { type: "all", view: "grouped" },
  content: { ...page(1, 1, null), status: "watching" },
};

function view(initial: InitialLibraryContent<LibraryItem>) {
  return (
    <NextIntlClientProvider locale="pt-BR" messages={messages}>
      <LibraryBrowser initial={initial} />
    </NextIntlClientProvider>
  );
}

async function choose(option: string) {
  await userEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
  await userEvent.click(
    await screen.findByRole("menuitemradio", { name: option }),
  );
  await userEvent.keyboard("{Escape}");
}

describe("LibraryBrowser", () => {
  const original = {
    push: window.history.pushState.bind(window.history),
    replace: window.history.replaceState.bind(window.history),
  };

  beforeEach(() => {
    original.replace(null, "", "/biblioteca");
    for (const [name, method] of [
      ["pushState", original.push],
      ["replaceState", original.replace],
    ] as const) {
      vi.spyOn(window.history, name).mockImplementation((data, unused, to) => {
        method(data, unused, to);
        if (to) url.listeners.forEach((listener) => listener());
      });
    }
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    load.mockReset();
  });

  it("a pílula abre a situação, e o próximo lote se soma sem repetir", async () => {
    load
      .mockResolvedValueOnce({ ok: true, content: page(1, 2, "c") })
      .mockResolvedValueOnce({ ok: true, content: page(2, 3, null) });
    render(view(overview));
    await userEvent.click(
      screen.getByRole("button", { name: "Assistindo 30" }),
    );
    expect(window.location.search).toBe("?situacao=watching");
    await screen.findByText("Título 2");
    await userEvent.click(
      screen.getByRole("button", { name: "Carregar mais" }),
    );
    await screen.findByText("Título 3");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(load).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: "watching", cursor: "c" }),
    );
    expect(screen.getByRole("status").textContent).toBe(
      "Mais 2 títulos carregados",
    );
  });

  it("falha na troca mantém o conteúdo anterior e permite tentar de novo", async () => {
    load
      .mockResolvedValueOnce({ ok: false, code: "UNAVAILABLE" })
      .mockResolvedValueOnce({ ok: true, content: page(5, 5, null) });
    render(view(overview));
    await choose("Lista");
    await screen.findByRole("alert");
    expect(screen.getByText("Título 1")).toBeTruthy();
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo" }),
    );
    await screen.findByText("Título 5");
    expect(screen.queryByText("Título 1")).toBeNull();
  });

  it("conteúdo novo do servidor pede de novo a quantidade carregada", async () => {
    original.replace(null, "", "/biblioteca?visao=lista");
    const filters = { type: "all", view: "list" } as const;
    load.mockResolvedValueOnce({ ok: true, content: page(3, 4, null) });
    const { rerender } = render(view({ filters, content: page(1, 2, "c") }));
    await userEvent.click(
      screen.getByRole("button", { name: "Carregar mais" }),
    );
    await screen.findByText("Título 4");

    load
      .mockResolvedValueOnce({ ok: true, content: page(1, 2, "d") })
      .mockResolvedValueOnce({ ok: true, content: page(4, 5, null) });
    rerender(view({ filters, content: page(1, 2, "d") }));
    await waitFor(() => expect(screen.queryByText("Título 3")).toBeNull());
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("depois de recarregar, volta à quantidade e à posição guardadas", async () => {
    original.replace(
      {
        flomoLibrary: { key: "/biblioteca?visao=lista", count: 4, scroll: 90 },
      },
      "",
      "/biblioteca?visao=lista",
    );
    load
      .mockResolvedValueOnce({ ok: true, content: page(1, 2, "c") })
      .mockResolvedValueOnce({ ok: true, content: page(3, 4, "d") });
    render(
      view({
        filters: { type: "all", view: "list" },
        content: page(1, 2, "c"),
      }),
    );
    await screen.findByText("Título 4");
    await waitFor(() => expect(window.scrollTo).toHaveBeenCalledWith(0, 90));
  });

  it("a busca vai para a URL, combina com o tipo e avisa quando não acha", async () => {
    original.replace(null, "", "/biblioteca/series");
    load.mockResolvedValueOnce({
      ok: true,
      content: { kind: "page", items: [], nextCursor: null, counts: COUNTS },
    });
    render(view({ ...overview, filters: { type: "tv", view: "grouped" } }));
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar na biblioteca" }),
      "xyz{Enter}",
    );
    await screen.findByText("Nenhum título encontrado para “xyz”");
    expect(window.location.search).toBe("?q=xyz");
    expect(load).toHaveBeenCalledWith(
      expect.objectContaining({
        mediaType: "tv",
        query: "xyz",
        defaultStatus: false,
      }),
    );
  });

  it("as pílulas mostram a contagem e trocam a situação", async () => {
    load.mockResolvedValueOnce({
      ok: true,
      content: { ...page(7, 7, null), status: "paused" },
    });
    render(view(overview));
    const chosen = screen.getByRole("button", { name: "Assistindo 30" });
    expect(chosen.getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Pausado 2" }));
    await screen.findByText("Título 7");
    expect(window.location.search).toBe("?situacao=paused");
  });

  it("as abas trocam o tipo sem mudar o título", async () => {
    load.mockResolvedValueOnce({
      ok: true,
      content: { ...page(8, 8, null), status: "watchlist" },
    });
    render(view(overview));
    await userEvent.click(screen.getByRole("tab", { name: "Filmes" }));
    await screen.findByText("Título 8");
    expect(window.location.pathname).toBe("/biblioteca/filmes");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Biblioteca",
    );
    expect(
      screen
        .getByRole("button", { name: "Quero ver 4" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});
