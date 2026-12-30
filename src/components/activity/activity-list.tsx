import type { DrawerItem } from "@/app/_activity/drawer-items";
import { ActivityItem } from "@/components/activity/activity-item";
import { EmptyState } from "@/components/empty-state";
import { FindPeopleButton } from "@/components/follow/find-people-button";
import { EmptyTv } from "@/components/illustrations/empty-tv";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export type ActivityListLabels = {
  emptyTitle: string;
  empty: string;
  quietTitle: string;
  quiet: string;
  findPeople: string;
  loadMore: string;
  errorTitle: string;
  error: string;
  retry: string;
  loading: string;
};

// Corpo do drawer de atividade (painel lateral e folha do celular): carregando,
// erro, os dois vazios (não segue ninguém ou sem atividade recente), a lista e
// "Ver mais".
export function ActivityList({
  labels,
  items,
  followsAnyone,
  hasMore,
  failed,
  pending,
  onLoad,
  onNavigate,
}: {
  labels: ActivityListLabels;
  items: DrawerItem[] | null;
  followsAnyone: boolean;
  hasMore: boolean;
  failed: boolean;
  pending: boolean;
  onLoad: (after: DrawerItem["cursor"] | null) => void;
  // Chamado ao navegar pela lista (a folha do celular se fecha).
  onNavigate?: () => void;
}) {
  const last = items?.at(-1);
  const retry = (
    <Button
      variant="secondary"
      onClick={() => onLoad(items?.length ? (last?.cursor ?? null) : null)}
    >
      {labels.retry}
    </Button>
  );
  return (
    <div className="flex flex-col gap-3">
      {failed ? (
        items?.length ? (
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm text-muted-foreground">{labels.error}</p>
            {retry}
          </div>
        ) : (
          <EmptyState
            icon={<EmptyTv className="size-28" />}
            title={labels.errorTitle}
            description={labels.error}
            action={retry}
          />
        )
      ) : null}
      {items === null && !failed ? (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner /> {labels.loading}
        </p>
      ) : null}
      {items && items.length === 0 && !failed ? (
        <EmptyState
          icon={<EmptyTv className="size-28" />}
          title={followsAnyone ? labels.quietTitle : labels.emptyTitle}
          description={followsAnyone ? labels.quiet : labels.empty}
          action={
            followsAnyone ? undefined : (
              <FindPeopleButton
                label={labels.findPeople}
                onNavigate={onNavigate}
              />
            )
          }
          secondaryAction={
            followsAnyone ? (
              <FindPeopleButton
                label={labels.findPeople}
                variant="secondary"
                onNavigate={onNavigate}
              />
            ) : undefined
          }
        />
      ) : null}
      {items && items.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border">
          {items.map((item) => (
            <ActivityItem key={item.key} item={item} onNavigate={onNavigate} />
          ))}
        </ul>
      ) : null}
      {hasMore && last ? (
        <Button
          variant="outline"
          className="rounded-full"
          disabled={pending}
          onClick={() => onLoad(last.cursor)}
        >
          {pending ? labels.loading : labels.loadMore}
        </Button>
      ) : null}
    </div>
  );
}
