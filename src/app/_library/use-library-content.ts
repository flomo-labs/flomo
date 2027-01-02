"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  appendBatch,
  keepTail,
  libraryRequest,
  loadedCount,
  type LibraryContent,
  type LibraryContentResult,
  type LibraryRequest,
} from "./library-content";
import type { LibraryFilterState } from "./library-view";

type Titled = { titleId: string };

// De onde a tela lê: a própria Biblioteca ou a de outra pessoa.
export type LibrarySource<I> = {
  // Endereço de um conjunto de filtros (também identifica o que foi lido).
  href: (filters: LibraryFilterState) => string;
  load: (request: LibraryRequest) => Promise<LibraryContentResult<I>>;
};

export type InitialLibraryContent<I> = {
  filters: LibraryFilterState;
  content: LibraryContent<I>;
};

type Entry<I> = {
  filters: LibraryFilterState;
  content: LibraryContent<I>;
  // Quantidade a pedir de novo (o conteúdo na tela pode estar velho).
  refresh?: number;
};

type State<I> = {
  source: InitialLibraryContent<I>;
  entries: Record<string, Entry<I>>;
  shown: string;
};

// Onde a quantidade carregada e a posição ficam guardadas: na entrada do
// histórico, que sobrevive a voltar e recarregar e não passa para uma visita
// nova.
const HISTORY_KEY = "flomoLibrary";
type Saved = { key: string; count: number; scroll?: number };

function readSaved(): Saved | undefined {
  return (window.history.state as { [HISTORY_KEY]?: Saved } | null)?.[
    HISTORY_KEY
  ];
}

function writeSaved(saved: Saved) {
  window.history.replaceState(
    { ...window.history.state, [HISTORY_KEY]: saved },
    "",
  );
}

function initialState<I>(
  source: InitialLibraryContent<I>,
  key: string,
): State<I> {
  return { source, entries: { [key]: source }, shown: key };
}

// Acesso fechado no meio do caminho: o que já tinha sido lido, de qualquer
// filtro, vira o aviso.
function store<I>(state: State<I>, key: string, entry: Entry<I>): State<I> {
  const entries = { ...state.entries, [key]: entry };
  if (entry.content.kind === "closed") {
    for (const [other, { filters }] of Object.entries(entries)) {
      entries[other] = { filters, content: entry.content };
    }
  }
  return { ...state, entries };
}

// Conteúdo novo do servidor (depois de marcar algo, por exemplo): o que foi
// guardado dos outros filtros fica velho, e o atual mantém o que já estava
// carregado até a mesma quantidade chegar de novo.
function withSource<I extends Titled>(
  state: State<I>,
  source: InitialLibraryContent<I>,
  key: string,
): State<I> {
  const entries: Record<string, Entry<I>> = {};
  for (const [k, entry] of Object.entries(state.entries)) {
    entries[k] = { ...entry, refresh: loadedCount(entry.content) };
  }
  const previous = state.entries[key];
  const count = previous ? loadedCount(previous.content) : 0;
  entries[key] =
    previous && count > loadedCount(source.content)
      ? {
          filters: source.filters,
          content: keepTail(previous.content, source.content),
          refresh: count,
        }
      : source;
  return { source, entries, shown: state.shown };
}

export function useLibraryContent<I extends Titled>(
  filters: LibraryFilterState,
  initial: InitialLibraryContent<I>,
  { href, load }: LibrarySource<I>,
) {
  const router = useRouter();
  const key = href(filters);
  const [state, setState] = useState(() =>
    initialState(initial, href(initial.filters)),
  );
  const [failed, setFailed] = useState<string | null>(null);
  const [more, setMore] = useState<{
    key: string;
    status: "loading" | "failed";
  }>();
  const [announced, setAnnounced] = useState(0);

  // Ajustes durante o render (padrão do React para estado derivado de prop).
  if (state.source !== initial) {
    setState(withSource(state, initial, href(initial.filters)));
  }
  if (state.entries[key] && state.shown !== key) {
    setState({ ...state, shown: key });
  }
  if (failed !== null && failed !== key) setFailed(null);

  const entry = state.entries[key];
  const needsLoad = !entry || entry.refresh !== undefined;
  const target = entry?.refresh ?? 0;
  const source = state.source;

  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const request = useCallback(
    async (input: LibraryRequest) => {
      const result = await loadRef.current(input);
      if (result.ok) return result.content;
      if (result.code === "UNAUTHENTICATED") {
        router.push(
          `/entrar?next=${encodeURIComponent(window.location.pathname)}`,
        );
      }
      throw new Error(result.code);
    },
    [router],
  );

  // Filtro ainda não lido (ou velho): pede tantos lotes quantos forem precisos
  // para chegar à quantidade que estava na tela.
  const filtersRef = useRef(filters);
  useEffect(() => {
    filtersRef.current = filters;
  });
  useEffect(() => {
    if (!needsLoad || failed === key) return;
    let cancelled = false;
    void (async () => {
      const current = filtersRef.current;
      try {
        const base = libraryRequest(current);
        let content = await request(base);
        // Os lotes seguintes repetem a situação que o primeiro usou.
        const status =
          (content.kind === "page" ? content.status : undefined) ?? base.status;
        while (
          !cancelled &&
          content.kind === "page" &&
          content.nextCursor &&
          content.items.length < target
        ) {
          content = appendBatch(
            content,
            await request({ ...base, status, cursor: content.nextCursor }),
          );
        }
        if (cancelled) return;
        setState((s) =>
          s.source === source
            ? store(s, key, { filters: current, content })
            : s,
        );
      } catch {
        if (!cancelled) setFailed(key);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, needsLoad, target, source, failed, request]);

  const busy = useRef(false);
  const batchStatus =
    entry?.content.kind === "page" ? entry.content.status : undefined;
  const cursor =
    entry?.content.kind === "page" && entry.refresh === undefined
      ? entry.content.nextCursor
      : null;
  const loadMore = useCallback(async () => {
    if (busy.current || !cursor) return;
    busy.current = true;
    setMore({ key, status: "loading" });
    try {
      const base = libraryRequest(filtersRef.current);
      const next = await request({
        ...base,
        status: batchStatus ?? base.status,
        cursor,
      });
      setState((s) => {
        const current = s.entries[key];
        if (s.source !== source || !current) return s;
        const content = appendBatch(current.content, next);
        return store(s, key, { ...current, content });
      });
      setAnnounced(loadedCount(next));
      setMore(undefined);
    } catch {
      setMore({ key, status: "failed" });
    } finally {
      busy.current = false;
    }
  }, [cursor, key, request, source, batchStatus]);

  // Restaura depois de recarregar ou de voltar a uma tela que o Next já tinha
  // descartado: pede de novo a quantidade guardada e volta à posição.
  const restoring = useRef<Saved | null>(null);
  useEffect(() => {
    const saved = readSaved();
    const current = state.entries[key];
    if (saved?.key !== key || current?.content.kind !== "page") return;
    if (saved.count <= current.content.items.length) return;
    restoring.current = saved;
    const frame = requestAnimationFrame(() =>
      setState((s) => ({
        ...s,
        entries: {
          ...s.entries,
          [key]: { ...current, refresh: saved.count },
        },
      })),
    );
    return () => cancelAnimationFrame(frame);
    // Só na montagem: depois disso quem cuida da quantidade é o estado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const count = entry ? loadedCount(entry.content) : 0;
  const settled = entry !== undefined && entry.refresh === undefined;
  useEffect(() => {
    if (!settled) return;
    const pending = restoring.current;
    if (pending?.key === key) {
      // O efeito acima ainda não aplicou o pedido.
      const current = state.entries[key]?.content;
      const complete =
        count >= pending.count ||
        (current?.kind === "page" && !current.nextCursor);
      if (!complete) return;
      restoring.current = null;
      if (pending.scroll !== undefined) window.scrollTo(0, pending.scroll);
    }
    const saved = readSaved();
    if (count > 0) {
      writeSaved({
        key,
        count,
        scroll: saved?.key === key ? saved.scroll : undefined,
      });
    }
  }, [key, count, settled, state.entries]);

  // Voltar de um título depois de marcar algo mostra o esqueleto por um
  // instante, e a posição se perde com a altura da página. Os efeitos de layout
  // rodam de novo quando a tela reaparece, e é aí que ela volta ao lugar.
  const shownRef = useRef({ key, count });
  useLayoutEffect(() => {
    shownRef.current = { key, count };
  });
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      const saved = readSaved();
      const now = shownRef.current;
      if (saved?.key !== now.key || saved.scroll === undefined) return;
      if (now.count >= saved.count) window.scrollTo(0, saved.scroll);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const rememberPosition = useCallback(() => {
    if (count > 0) writeSaved({ key, count, scroll: window.scrollY });
  }, [key, count]);

  // Recarregar não passa por nenhum clique: a posição é anotada na saída.
  useEffect(() => {
    window.addEventListener("pagehide", rememberPosition);
    return () => window.removeEventListener("pagehide", rememberPosition);
  }, [rememberPosition]);

  const retry = useCallback(() => setFailed(null), []);

  return {
    // O que está na tela: o do filtro atual ou, enquanto ele não chega, o
    // anterior (`pending`).
    shown: entry ?? state.entries[state.shown]!,
    pending: needsLoad && !entry,
    failed: failed === key,
    retry,
    loadMore,
    loadingMore: more?.key === key && more.status === "loading",
    moreFailed: more?.key === key && more.status === "failed",
    announced,
    rememberPosition,
  };
}
