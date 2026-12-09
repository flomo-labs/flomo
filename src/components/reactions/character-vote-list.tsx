"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { tmdbImageUrl } from "@/infra/catalog/tmdb/images";
import { cn } from "@/lib/utils";

export type VoteCandidate = {
  personId: string;
  name: string;
  character: string | null;
  profilePath: string | null;
};

// Elenco como botões de escolha única (o voto no personagem favorito); tocar
// no escolhido de novo tira o voto. Só apresenta: quem usa guarda o estado e
// grava. `counts` mostra os votos de todos por pessoa, sem identificar ninguém.
export function CharacterVoteList({
  candidates,
  selectedId,
  counts,
  disabled = false,
  groupLabel,
  onSelect,
}: {
  candidates: readonly VoteCandidate[];
  selectedId: string | null;
  counts: Record<string, number>;
  disabled?: boolean;
  groupLabel: string;
  onSelect: (candidate: VoteCandidate) => void;
}) {
  return (
    <div
      role="group"
      aria-label={groupLabel}
      className="-mx-1 -mt-1 flex min-w-0 gap-2 overflow-x-auto px-1 pt-1 pb-1"
    >
      {candidates.map((c) => {
        const on = c.personId === selectedId;
        const votes = counts[c.personId] ?? 0;
        const src = tmdbImageUrl(c.profilePath, "w92");
        return (
          <button
            key={c.personId}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onSelect(c)}
            className={cn(
              "flex w-18 shrink-0 flex-col items-center gap-1 rounded-card p-1.5 text-center text-xs text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
              on && "bg-primary/10 text-foreground ring-1 ring-primary",
            )}
          >
            <Avatar size="lg" className="size-12">
              {src ? <AvatarImage src={src} alt="" /> : null}
              <AvatarFallback>{c.name.slice(0, 1)}</AvatarFallback>
            </Avatar>
            <span className="line-clamp-1 w-full font-medium text-foreground">
              {c.character ?? c.name}
            </span>
            {c.character ? (
              <span className="line-clamp-1 w-full">{c.name}</span>
            ) : null}
            {votes > 0 ? (
              <span className="tabular-nums opacity-80">{votes}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
