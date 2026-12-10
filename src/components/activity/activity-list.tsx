import Link from "next/link";
import type { DrawerItem } from "@/app/_activity/drawer-items";
import { ActivityItem } from "@/components/activity/activity-item";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export type ActivityListLabels = {
  empty: string;
  emptyLink: string;
  loadMore: string;
  error: string;
  retry: string;
  loading: string;
};

// Corpo do drawer de atividade (painel lateral e folha do celular): carregando,
// erro, vazio com a chamada para seguir pessoas, a lista e "Ver mais".
export function ActivityList({
  labels,
  items,
  hasMore,
  failed,
  pending,
  onLoad,
  onNavigate,
}: {
  labels: ActivityListLabels;
  items: DrawerItem[] | null;
  hasMore: boolean;
  failed: boolean;
  pending: boolean;
  onLoad: (after: DrawerItem["cursor"] | null) => void;
  // Chamado ao seguir o link do vazio (a folha do celular se fecha).
  onNavigate?: () => void;
}) {
  const last = items?.at(-1);
  return (
    <div className="flex flex-col gap-3">
      {failed ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-muted-foreground">{labels.error}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              onLoad(items?.length ? (last?.cursor ?? null) : null)
            }
          >
            {labels.retry}
          </Button>
        </div>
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
        <p className="text-sm text-muted-foreground">
          {labels.empty}{" "}
          <Link
            href="/buscar?tipo=pessoas"
            onClick={onNavigate}
            className="underline"
          >
            {labels.emptyLink}
          </Link>
        </p>
      ) : null}
      {items && items.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border">
          {items.map((item) => (
            <ActivityItem key={item.key} item={item} />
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
