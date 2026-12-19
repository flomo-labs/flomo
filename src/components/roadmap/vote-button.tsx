"use client";

import { cn } from "cn";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { fill, type IdeaLabels } from "./labels";

// Botão de voto da ideia (#266): seta e contagem numa coluna. Votado fica
// preenchido em magenta, e o estado também vai em `aria-pressed` e no nome
// acessível, nunca só na cor. Ideia fechada (lançada, recusada, duplicada)
// mostra só o número, sem botão. A contagem é anunciada ao mudar.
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
  const box =
    "flex min-h-touch min-w-touch shrink-0 flex-col items-center justify-center gap-0.5 rounded-field px-2 py-1.5 text-sm font-semibold tabular-nums";
  const number = <span aria-live="polite">{count}</span>;
  if (closed) {
    return (
      <div
        role="img"
        aria-label={fill(labels.closedAria, { title, count })}
        className={cn(box, "bg-field-fill text-muted-foreground")}
      >
        <Icon name="arrowUp" className="size-4" />
        {number}
      </div>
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
      className={cn(box, "h-auto pointer-coarse:h-auto")}
    >
      <Icon name="arrowUp" className="size-4" />
      {number}
    </Button>
  );
}
