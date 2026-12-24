"use client";

import { toast } from "sonner";
import { reorderIdeasAction } from "@/app/_ideas/actions";
import { fill } from "@/components/early-access/labels";
import { useEarlyAccessAction } from "@/components/early-access/use-early-access-action";
import { Icon } from "@/components/icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { IconButton } from "@/components/ui/icon-button";
import { moveIdea } from "@/domain/idea/order";
import type { QueuedIdea } from "@/domain/idea/ports";
import messages from "@/messages/pt-BR.json";
import { IdeaSummary } from "./idea-summary";
import type { IdeaModerationLabels } from "./labels";

// Publicadas (#934), na ordem de /em-breve: subir e descer mudam a ordem
// manual. Sem ordenação por coluna, que esconderia a ordem da página. Com
// `movable` falso (lançadas) só há a mudança de andamento.
export function PublishedIdeaList({
  ideas,
  movable = false,
  caption,
  empty,
  onEdit,
  labels,
}: {
  ideas: QueuedIdea[];
  movable?: boolean;
  caption: string;
  empty: string;
  onEdit: (idea: QueuedIdea) => void;
  labels: IdeaModerationLabels;
}) {
  const { pending, run } = useEarlyAccessAction(labels.failed);

  const columns: DataTableColumn<QueuedIdea>[] = [
    {
      id: "idea",
      header: labels.ideaColumn,
      primary: true,
      cell: (i) => <IdeaSummary idea={i} />,
    },
    {
      id: "status",
      header: labels.statusColumn,
      cell: (i) => (
        <Badge variant="outline">
          {messages.emBreve.status[i.status]}
          {i.progress === null ? "" : ` · ${i.progress}%`}
        </Badge>
      ),
    },
    { id: "votes", header: labels.votesColumn, cell: (i) => i.voteCount },
  ];

  const arrow = (idea: QueuedIdea, delta: -1 | 1) => {
    const ids = moveIdea(ideas, idea.id, delta);
    return (
      <IconButton
        size="sm"
        disabled={pending || !ids}
        aria-label={fill(
          delta === -1 ? labels.moveUpAria : labels.moveDownAria,
          { title: idea.title },
        )}
        onClick={() => {
          if (!ids) return;
          run(
            () => reorderIdeasAction({ ids }),
            () => toast.success(labels.orderSaved),
          );
        }}
      >
        <Icon
          name="arrowUp"
          aria-hidden
          className={delta === 1 ? "rotate-180" : undefined}
        />
      </IconButton>
    );
  };

  return (
    <DataTable
      columns={columns}
      rows={ideas}
      getRowKey={(i) => i.id}
      caption={caption}
      empty={empty}
      actions={(i) => (
        <>
          {movable ? (
            <>
              {arrow(i, -1)}
              {arrow(i, 1)}
            </>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            aria-label={fill(labels.editStatusAria, { title: i.title })}
            onClick={() => onEdit(i)}
          >
            {labels.editStatus}
          </Button>
        </>
      )}
    />
  );
}
