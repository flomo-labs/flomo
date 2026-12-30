"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import {
  SearchCombobox,
  type SearchComboboxLabels,
  type SearchPeopleLabels,
  type SearchRecentLabels,
} from "@/components/catalog/search-combobox";
import { Icon } from "@/components/icon";
import { searchMorph } from "@/components/shell/search-morph";
import { searchHref } from "@/lib/search-url";
import { cn } from "@/lib/utils";

const FIELD_ID = "mobile-search-q";
// Duração da abertura (search-morph.ts): a página de baixo só some depois dela.
const REVEAL_MS = 450;

// Lupa do cabeçalho do celular + a busca em tela cheia (#601).
// - O foco do campo acontece dentro do toque (flushSync + focus): no iOS o
//   teclado só abre se o foco vem do gesto.
// - Abrir empilha uma entrada no histórico, para o botão voltar do Android
//   fechar só a busca. O X desfaz essa entrada (history.back); escolher uma
//   sugestão a substitui (router.replace), então o voltar seguinte leva à
//   tela de onde a pessoa saiu.
// - A pílula do cabeçalho se transforma na barra de busca e, no X ou no voltar,
//   a barra encolhe de volta (#604, `search-morph.ts`). Ir a um resultado troca
//   de tela na hora.
// - A tela cheia vai para o body (portal): a pílula do cabeçalho e a
//   navegação flutuante têm camadas próprias e ficariam por cima.
export function MobileSearchTrigger({
  openLabel,
  closeLabel,
  labels,
  peopleLabels,
  recentLabels,
}: {
  openLabel: string;
  closeLabel: string;
  labels: SearchComboboxLabels;
  peopleLabels?: SearchPeopleLabels;
  recentLabels?: SearchRecentLabels;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const pushed = useRef(false);
  const screen = useRef<HTMLFormElement>(null);
  // Pílula do cabeçalho, de onde a barra sai e para onde volta.
  const pill = useRef<HTMLElement | null>(null);
  const leaving = useRef<Promise<void> | null>(null);

  function show(event: React.MouseEvent<HTMLButtonElement>) {
    pill.current = event.currentTarget.parentElement ?? event.currentTarget;
    leaving.current = null;
    // O estado novo do history é ignorado pelo Next (a URL não muda).
    window.history.pushState(null, "");
    pushed.current = true;
    flushSync(() => {
      setClosing(false);
      setOpen(true);
    });
    document.getElementById(FIELD_ID)?.focus();
    // Depois do foco: o teclado do iOS só abre com o foco dentro do toque.
    if (screen.current) {
      void searchMorph(screen.current, pill.current, "open");
    }
  }

  // Saída animada. X e voltar podem chegar juntos: os dois esperam a mesma.
  const leave = useCallback(() => {
    leaving.current ??= (async () => {
      document.getElementById(FIELD_ID)?.blur();
      flushSync(() => setClosing(true));
      if (screen.current && pill.current) {
        await searchMorph(screen.current, pill.current, "close");
      }
    })();
    return leaving.current;
  }, []);

  const onScreenClose = useCallback((reason: "dismiss" | "navigate") => {
    setOpen(false);
    if (reason === "dismiss" && pushed.current) window.history.back();
    // Ao navegar, router.replace ocupa a entrada empilhada.
    pushed.current = false;
  }, []);

  // Botão voltar (Android) e gesto de voltar (iOS): fecha só a busca.
  useEffect(() => {
    if (!open) return;
    function onPopState() {
      pushed.current = false;
      void leave().then(() => setOpen(false));
    }
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, [open, leave]);

  return (
    <>
      <button
        type="button"
        data-search-trigger
        aria-label={openLabel}
        onClick={show}
        className="relative grid size-control-lg cursor-pointer place-items-center rounded-full text-muted-foreground after:absolute after:-inset-1 after:rounded-full hover:text-foreground md:hidden"
      >
        <Icon name="search" className="size-5" />
      </button>
      {open
        ? createPortal(
            <form
              ref={screen}
              role="search"
              action="/buscar"
              className={cn(
                "fixed inset-0 z-overlay md:hidden",
                closing && "pointer-events-none",
              )}
              onSubmit={(event) => {
                // Enter sem escolher sugestão: busca como a tela /buscar.
                event.preventDefault();
                const term = new FormData(event.currentTarget)
                  .get("q")
                  ?.toString()
                  .trim();
                if (!term) return;
                onScreenClose("navigate");
                router.replace(searchHref({ query: term }));
              }}
            >
              <div
                data-slot="search-backdrop"
                aria-hidden
                className="absolute inset-0 bg-background"
              />
              <SearchCombobox
                id={FIELD_ID}
                withIcon
                required
                startEngaged
                pageHideDelay={REVEAL_MS}
                replaceNavigation
                onScreenClose={onScreenClose}
                beforeDismiss={leave}
                closing={closing}
                mobileScreen={{ close: closeLabel }}
                labels={labels}
                peopleLabels={peopleLabels}
                recentLabels={recentLabels}
                className="h-touch rounded-full pl-9 text-base"
              />
            </form>,
            document.body,
          )
        : null}
    </>
  );
}
