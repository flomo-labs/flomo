"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { tmdbImageUrl } from "@/infra/catalog/tmdb/images";
import { cn } from "@/lib/utils";

export type VoteCandidate = {
  personId: string;
  name: string;
  character: string | null;
  profilePath: string | null;
};

// Ordem dos mais votados: votos decrescentes e, em empate, personagem (ou
// nome) em ordem alfabética, igual ao critério do servidor. Quem não tem voto
// vai depois, na ordem do elenco.
export function orderByVotes(
  candidates: readonly VoteCandidate[],
  counts: Record<string, number>,
): VoteCandidate[] {
  const voted = candidates.filter((c) => (counts[c.personId] ?? 0) > 0);
  const rest = candidates.filter((c) => (counts[c.personId] ?? 0) <= 0);
  voted.sort(
    (a, b) =>
      (counts[b.personId] ?? 0) - (counts[a.personId] ?? 0) ||
      (a.character ?? a.name).localeCompare(b.character ?? b.name, "pt-BR"),
  );
  return [...voted, ...rest];
}

// Elenco como botões de escolha única (o voto no personagem favorito); tocar
// no escolhido de novo tira o voto. Só apresenta: quem usa guarda o estado e
// grava. Sem voto da pessoa (`selectedId` nulo) a lista fica na ordem do
// elenco e sem números, para a ordem dos mais votados não induzir o voto. Com
// voto, ordena por votos e mostra as contagens (sem identificar ninguém). A
// reordenação anima suave (sem movimento se a pessoa pediu menos movimento),
// o foco acompanha o botão e a mudança é avisada de forma discreta.
export function CharacterVoteList({
  candidates,
  selectedId,
  counts,
  disabled = false,
  groupLabel,
  orderAnnouncement,
  onSelect,
}: {
  candidates: readonly VoteCandidate[];
  selectedId: string | null;
  counts: Record<string, number>;
  disabled?: boolean;
  groupLabel: string;
  orderAnnouncement: string;
  onSelect: (candidate: VoteCandidate) => void;
}) {
  const ranked = selectedId !== null;
  const list = useMemo(
    () => (ranked ? orderByVotes(candidates, counts) : [...candidates]),
    [ranked, candidates, counts],
  );
  const order = list.map((c) => c.personId).join(",");
  const root = useRef<HTMLDivElement>(null);
  const lefts = useRef<Map<string, number>>(new Map());
  const live = useRef<HTMLParagraphElement>(null);
  const previous = useRef<{ order: string; ranked: boolean } | null>(null);

  // FLIP: compara a posição de cada botão antes e depois e desliza até o novo
  // lugar. O foco volta ao botão que o tinha (mover o nó pode soltá-lo).
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const focusedId = (document.activeElement as HTMLElement | null)?.dataset
      ?.personId;
    const reduce = (
      window.matchMedia?.("(prefers-reduced-motion: reduce)") ?? {
        matches: false,
      }
    ).matches;
    const next = new Map<string, number>();
    for (const b of el.querySelectorAll<HTMLElement>("[data-person-id]")) {
      const id = b.dataset.personId as string;
      next.set(id, b.offsetLeft);
      const before = lefts.current.get(id);
      if (
        !reduce &&
        typeof b.animate === "function" &&
        before !== undefined &&
        before !== b.offsetLeft
      ) {
        b.animate(
          [
            { transform: `translateX(${before - b.offsetLeft}px)` },
            { transform: "translateX(0)" },
          ],
          { duration: 250, easing: "ease-out" },
        );
      }
      if (focusedId === id && document.activeElement !== b) {
        b.focus({ preventScroll: true });
      }
    }
    lefts.current = next;
    // Avisa só quando a ordem muda depois do voto, sem repetir a lista.
    const was = previous.current;
    if (live.current) {
      live.current.textContent =
        ranked && was?.ranked && was.order !== order ? orderAnnouncement : "";
    }
    previous.current = { order, ranked };
  }, [order, ranked, orderAnnouncement]);

  return (
    <>
      <div
        ref={root}
        role="group"
        aria-label={groupLabel}
        className="-mx-1 -mt-1 flex min-w-0 gap-2 overflow-x-auto px-1 pt-1 pb-1 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]"
      >
        {list.map((c) => {
          const on = c.personId === selectedId;
          const votes = ranked ? (counts[c.personId] ?? 0) : 0;
          const src = tmdbImageUrl(c.profilePath, "w92");
          return (
            <button
              key={c.personId}
              data-person-id={c.personId}
              type="button"
              aria-pressed={on}
              disabled={disabled}
              onClick={() => onSelect(c)}
              className={cn(
                "flex w-20 shrink-0 flex-col items-center gap-1 rounded-card p-1.5 text-center text-xs text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
                on && "bg-primary/10 text-foreground ring-1 ring-primary",
              )}
            >
              <Avatar size="lg" className="size-12">
                {src ? <AvatarImage src={src} alt="" /> : null}
                <AvatarFallback>{c.name.slice(0, 1)}</AvatarFallback>
              </Avatar>
              <span className="line-clamp-2 w-full font-medium text-foreground">
                {c.character ?? c.name}
              </span>
              {c.character ? (
                <span className="line-clamp-2 w-full">{c.name}</span>
              ) : null}
              {votes > 0 ? (
                <span className="tabular-nums opacity-80">{votes}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p ref={live} role="status" aria-live="polite" className="sr-only" />
    </>
  );
}
