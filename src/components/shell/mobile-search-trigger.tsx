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
import { searchHref } from "@/lib/search-url";

const FIELD_ID = "mobile-search-q";
// Duração da abertura (450ms em globals.css): a página de baixo só some depois dela.
const REVEAL_MS = 450;

// Lupa do cabeçalho do celular + a busca em tela cheia (#601).
// - O foco do campo acontece dentro do toque (flushSync + focus): no iOS o
//   teclado só abre se o foco vem do gesto.
// - Abrir empilha uma entrada no histórico, para o botão voltar do Android
//   fechar só a busca. O X desfaz essa entrada (history.back); escolher uma
//   sugestão a substitui (router.replace), então o voltar seguinte leva à
//   tela de onde a pessoa saiu.
// - A tela cheia abre crescendo a partir da pílula do cabeçalho (CSS,
//   `animate-search-reveal`); o fechar é instantâneo.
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
  // Retângulo da pílula do cabeçalho (distâncias às bordas da janela), de onde
  // a tela cheia cresce.
  const [origin, setOrigin] = useState<{
    t: number;
    r: number;
    b: number;
    l: number;
  } | null>(null);
  const pushed = useRef(false);

  function show(event: React.MouseEvent<HTMLButtonElement>) {
    const pill = event.currentTarget.parentElement ?? event.currentTarget;
    const rect = pill.getBoundingClientRect();
    setOrigin({
      t: rect.top,
      r: window.innerWidth - rect.right,
      b: window.innerHeight - rect.bottom,
      l: rect.left,
    });
    // O estado novo do history é ignorado pelo Next (a URL não muda).
    window.history.pushState(null, "");
    pushed.current = true;
    flushSync(() => setOpen(true));
    document.getElementById(FIELD_ID)?.focus();
  }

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
      setOpen(false);
    }
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label={openLabel}
        onClick={show}
        className="relative grid size-control-lg cursor-pointer place-items-center rounded-full text-muted-foreground after:absolute after:-inset-1 after:rounded-full hover:text-foreground md:hidden"
      >
        <Icon name="search" className="size-5" />
      </button>
      {open
        ? createPortal(
            <form
              role="search"
              action="/buscar"
              className="animate-search-reveal fixed inset-0 z-overlay md:hidden"
              style={
                origin
                  ? ({
                      "--reveal-t": `${origin.t}px`,
                      "--reveal-r": `${origin.r}px`,
                      "--reveal-b": `${origin.b}px`,
                      "--reveal-l": `${origin.l}px`,
                    } as React.CSSProperties)
                  : undefined
              }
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
              <SearchCombobox
                id={FIELD_ID}
                withIcon
                required
                startEngaged
                pageHideDelay={REVEAL_MS}
                replaceNavigation
                onScreenClose={onScreenClose}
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
