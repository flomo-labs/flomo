"use client";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { VOTABLE_IDEA_STATUSES, type IdeaStatus } from "@/contracts/idea";
import type { Idea } from "@/domain/idea/ports";
import { fill, votesText, type IdeaLabels } from "./labels";
import { VoteButton } from "./vote-button";

// Planejado: contorno rosa. Em estudo: contorno cinza. Nova: secundária. Em
// desenvolvimento: cheia. O texto da etiqueta sempre diz o status.
const BADGE: Partial<
  Record<
    IdeaStatus,
    { variant: "default" | "outline" | "secondary"; className?: string }
  >
> = {
  in_development: { variant: "default" },
  planned: {
    variant: "outline",
    className: "border-accent-text! text-accent-text!",
  },
  exploring: { variant: "outline" },
  open: { variant: "secondary" },
  shipped: { variant: "secondary" },
};

function ago(date: Date) {
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
  if (days < 1) return rtf.format(0, "day");
  if (days < 30) return rtf.format(-days, "day");
  if (days < 365) return rtf.format(-Math.floor(days / 30), "month");
  return rtf.format(-Math.floor(days / 365), "year");
}

// Cartão de ideia (#266): voto à esquerda, título, descrição em duas linhas,
// etiqueta de status e a linha "por handle · há X · N votos · você votou".
// `featured` é a variante da seção Em desenvolvimento, com destaque e barra de
// progresso.
export function IdeaCard({
  idea,
  voted,
  voteCount,
  onToggleVote,
  featured = false,
  labels,
}: {
  idea: Idea;
  voted: boolean;
  voteCount: number;
  onToggleVote: () => void;
  featured?: boolean;
  labels: IdeaLabels;
}) {
  const badge = BADGE[idea.status];
  const closed = !(VOTABLE_IDEA_STATUSES as readonly string[]).includes(
    idea.status,
  );
  const author =
    idea.authorHandle ??
    (idea.origin === "team" ? labels.byTeam : labels.byFormerUser);
  return (
    <Card
      variant={featured ? "highlight" : "default"}
      padding="lg"
      render={<li />}
      className="flex items-start gap-3"
    >
      <VoteButton
        title={idea.title}
        voted={voted}
        count={voteCount}
        closed={closed}
        onToggle={onToggleVote}
        labels={labels}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="font-semibold break-words">{idea.title}</h3>
          {badge ? (
            <Badge variant={badge.variant} className={badge.className}>
              {labels.status[idea.status]}
            </Badge>
          ) : null}
        </div>
        {idea.description ? (
          <p className="line-clamp-2 text-muted-foreground">
            {idea.description}
          </p>
        ) : null}
        {featured && idea.progress !== null ? (
          <Progress
            value={idea.progress}
            aria-label={fill(labels.progressAria, { title: idea.title })}
            indicatorClassName="motion-reduce:transition-none"
          />
        ) : null}
        <p className="text-xs text-muted-foreground">
          {fill(labels.byHandle, { handle: author })}
          {" · "}
          {ago(idea.createdAt)}
          {" · "}
          {votesText(labels, voteCount)}
          {voted ? ` · ${labels.youVoted}` : ""}
        </p>
      </div>
    </Card>
  );
}
