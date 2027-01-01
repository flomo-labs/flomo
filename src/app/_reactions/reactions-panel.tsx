"use client";

import { useState, useTransition } from "react";
import {
  CharacterVoteList,
  type VoteCandidate,
} from "@/components/reactions/character-vote-list";
import { ReactionChips } from "@/components/reactions/reaction-chips";
import type { Reaction } from "@/contracts/reaction";
import { loadReactionCounts } from "./panel-actions";
import {
  reactToItem,
  removeFavoriteCharacter,
  removeReactionFromItem,
  voteFavoriteCharacter,
  type ReactionActionResult,
} from "./actions";

export type ReactionsPanelLabels = {
  reactionsTitle: string;
  reactions: Record<Reaction, string>;
  characterTitle: string;
  characterOrderChanged: string;
  failed: string;
};

type Target = { titleId: string } | { episodeId: string };

// Reações e voto no personagem favorito de um episódio ou filme já visto.
// Mostra na hora o que a pessoa escolheu e desfaz se a gravação falhar. Os
// números são os de todos os usuários (sem identificar ninguém) e se ajustam
// com a escolha da própria pessoa. Reaproveitável pela folha dos Seguintes
// (#653).
export function ReactionsPanel({
  target,
  candidates,
  initialReactions,
  initialVoteId,
  initialReactionCounts,
  initialVoteCounts,
  labels,
  compact,
  framed = false,
}: {
  compact?: boolean;
  // Tela do filme e do episódio (#1217): cada pergunta no seu cartão.
  framed?: boolean;
  target: Target;
  candidates: readonly VoteCandidate[];
  initialReactions: readonly Reaction[];
  initialVoteId: string | null;
  initialReactionCounts: Partial<Record<Reaction, number>>;
  initialVoteCounts: Record<string, number>;
  labels: ReactionsPanelLabels;
}) {
  const [reactions, setReactions] = useState(initialReactions);
  const [reactionCounts, setReactionCounts] = useState(initialReactionCounts);
  const [voteId, setVoteId] = useState(initialVoteId);
  const [voteCounts, setVoteCounts] = useState(initialVoteCounts);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(action: () => Promise<ReactionActionResult>, undo: () => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          undo();
          setError(result.error.message || labels.failed);
          return;
        }
        // O servidor só manda as contagens a quem já reagiu ou votou: relê
        // depois de gravar para ter os números de todos (e a ordem certa).
        const fresh = await loadReactionCounts(target);
        if (fresh) {
          setReactionCounts(fresh.reactionCounts);
          setVoteCounts(fresh.voteCounts);
        }
      } catch {
        undo();
        setError(labels.failed);
      }
    });
  }

  function toggle(reaction: Reaction) {
    const had = reactions.includes(reaction);
    const delta = had ? -1 : 1;
    const apply = (d: number, on: boolean) => {
      setReactions((prev) =>
        on
          ? [...prev.filter((r) => r !== reaction), reaction]
          : prev.filter((r) => r !== reaction),
      );
      setReactionCounts((prev) => ({
        ...prev,
        [reaction]: Math.max(0, (prev[reaction] ?? 0) + d),
      }));
    };
    apply(delta, !had);
    save(
      () =>
        had
          ? removeReactionFromItem({ ...target, reaction })
          : reactToItem({ ...target, reaction }),
      () => apply(-delta, had),
    );
  }

  function select(candidate: VoteCandidate) {
    const previous = voteId;
    const next = candidate.personId === previous ? null : candidate.personId;
    const apply = (from: string | null, to: string | null) => {
      setVoteId(to);
      setVoteCounts((prev) => {
        const copy = { ...prev };
        if (from) copy[from] = Math.max(0, (copy[from] ?? 0) - 1);
        if (to) copy[to] = (copy[to] ?? 0) + 1;
        return copy;
      });
    };
    apply(previous, next);
    save(
      () =>
        next === null
          ? removeFavoriteCharacter(target)
          : voteFavoriteCharacter({
              ...target,
              personId: candidate.personId,
              personName: candidate.name,
              character: candidate.character,
            }),
      () => apply(next, previous),
    );
  }

  // Sem cartão, `display: contents` deixa o bloco como está.
  const frame = framed ? "min-w-0 rounded-card bg-surface p-4" : "contents";
  const heading = framed ? "text-sm font-bold" : "text-sm font-medium";

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className={frame}>
        <section
          className="flex min-w-0 flex-col gap-2"
          aria-label={labels.reactionsTitle}
        >
          <h2 className={heading}>{labels.reactionsTitle}</h2>
          <ReactionChips
            selected={reactions}
            counts={reactionCounts}
            disabled={pending}
            labels={labels.reactions}
            groupLabel={labels.reactionsTitle}
            onToggle={toggle}
            compact={compact}
          />
        </section>
      </div>
      {candidates.length > 0 ? (
        <div className={frame}>
          <section
            className="flex min-w-0 flex-col gap-2"
            aria-label={labels.characterTitle}
          >
            <h2 className={heading}>{labels.characterTitle}</h2>
            <CharacterVoteList
              candidates={candidates}
              selectedId={voteId}
              counts={voteCounts}
              disabled={pending}
              groupLabel={labels.characterTitle}
              orderAnnouncement={labels.characterOrderChanged}
              onSelect={select}
            />
          </section>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
