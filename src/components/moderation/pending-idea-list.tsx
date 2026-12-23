"use client";

import { toast } from "sonner";
import { reviewIdeaAction } from "@/app/_ideas/actions";
import { fill } from "@/components/early-access/labels";
import { useEarlyAccessAction } from "@/components/early-access/use-early-access-action";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import type { QueuedIdea } from "@/domain/idea/ports";
import { IdeaSummary } from "./idea-summary";
import { formatDate, type IdeaModerationLabels } from "./labels";

// Fila das ideias em análise (#934): Publicar à vista, Recusar e Fundir no
// menu "…".
export function PendingIdeaList({
  ideas,
  onDecline,
  onMerge,
  labels,
}: {
  ideas: QueuedIdea[];
  onDecline: (idea: QueuedIdea) => void;
  onMerge: (idea: QueuedIdea) => void;
  labels: IdeaModerationLabels;
}) {
  const { pending, run } = useEarlyAccessAction(labels.failed);
  const authorOf = (i: QueuedIdea) =>
    i.authorHandle ?? (i.origin === "team" ? labels.team : labels.formerUser);

  const columns: DataTableColumn<QueuedIdea>[] = [
    {
      id: "idea",
      header: labels.ideaColumn,
      primary: true,
      cell: (i) => <IdeaSummary idea={i} />,
    },
    {
      id: "author",
      header: labels.authorColumn,
      sortValue: authorOf,
      cell: authorOf,
    },
    {
      id: "date",
      header: labels.dateColumn,
      sortValue: (i) => i.createdAt.getTime(),
      cell: (i) => formatDate(i.createdAt),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={ideas}
      getRowKey={(i) => i.id}
      caption={labels.queueTitle}
      empty={labels.queueEmpty}
      actions={(i) => (
        <>
          <Button
            size="sm"
            disabled={pending}
            aria-label={fill(labels.publishAria, { title: i.title })}
            onClick={() =>
              run(
                () => reviewIdeaAction({ id: i.id, status: "open" }),
                () => toast.success(labels.published),
              )
            }
          >
            {labels.publish}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <IconButton
                  size="sm"
                  disabled={pending}
                  aria-label={fill(labels.moreAria, { title: i.title })}
                />
              }
            >
              <Icon name="ellipsisHorizontal" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onClick={() => onMerge(i)}>
                {labels.merge}
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={() => onDecline(i)}
              >
                {labels.decline}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
    />
  );
}
