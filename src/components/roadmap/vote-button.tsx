"use client";

import { cn } from "cn";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { fill, votesText, type IdeaLabels } from "./labels";

// Botão de voto da ideia (#266): pílula com rótulo e contagem ("Votar · 61",
// "Votado · 96" com check). Votado fica preenchido em magenta, e o estado
// também vai no rótulo, em `aria-pressed` e no nome acessível, nunca só na
// cor. Ideia fechada (lançada, recusada, duplicada) mostra só "N votos", sem
// botão. A contagem é anunciada ao mudar.
export function VoteButton({
  title,
  voted,
  count,
  closed = false,
  onToggle,
  labels,
}: {
  title: string;
  voted: boolean;
  count: number;
  closed?: boolean;
  onToggle: () => void;
  labels: IdeaLabels;
}) {
  if (closed) {
    return (
      <span
        role="img"
        aria-label={fill(labels.closedAria, { title, count })}
        className={cn(
          "inline-flex h-control w-fit shrink-0 items-center rounded-full bg-field-fill px-3 text-sm font-medium text-muted-foreground tabular-nums",
        )}
      >
        {votesText(labels, count)}
      </span>
    );
  }
  return (
    <Button
      type="button"
      variant={voted ? "default" : "outline"}
      aria-pressed={voted}
      aria-label={fill(voted ? labels.unvoteAria : labels.voteAria, {
        title,
        count,
      })}
      onClick={onToggle}
      className="shrink-0 font-semibold tabular-nums"
    >
      <Icon name={voted ? "check" : "arrowUp"} />
      {voted ? labels.voted : labels.vote}
      <span aria-live="polite" className="font-medium opacity-70">
        · {count}
      </span>
    </Button>
  );
}
