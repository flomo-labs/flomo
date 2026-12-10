"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  loadFriendActivityAction,
  type DrawerPage,
} from "@/app/_activity/actions";
import type { DrawerItem } from "@/app/_activity/drawer-items";
import { ActivityItem } from "@/components/activity/activity-item";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Spinner } from "@/components/ui/spinner";

export type ActivityDrawerLabels = {
  open: string;
  title: string;
  description: string;
  empty: string;
  emptyLink: string;
  loadMore: string;
  error: string;
  retry: string;
  loading: string;
};

// Drawer de atividade dos amigos (#722, ADR-005): botão no cabeçalho que abre
// uma folha (de baixo no celular, painel à direita no desktop) com o que quem
// a pessoa segue fez, do mais recente para o mais antigo, por cursor. Só busca
// dados ao abrir e ao pedir mais (sem polling nem realtime); fechar e abrir de
// novo recarrega do começo.
export function ActivityDrawer({ labels }: { labels: ActivityDrawerLabels }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<DrawerItem[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function load(after: DrawerItem["cursor"] | null) {
    startTransition(async () => {
      const page: DrawerPage = await loadFriendActivityAction(after);
      if (!page.ok) {
        setFailed(true);
        return;
      }
      setFailed(false);
      setHasMore(page.hasMore);
      setItems((current) =>
        after && current ? [...current, ...page.items] : page.items,
      );
    });
  }

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setItems(null);
      load(null);
    }
  }

  const last = items?.at(-1);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          <IconButton
            tone="translucent"
            size="lg"
            aria-label={labels.open}
            className="shrink-0"
          />
        }
      >
        <Icon name="time" />
      </DialogTrigger>
      <DialogContent className="sm:top-2! sm:right-2! sm:bottom-2! sm:left-auto! sm:h-[calc(100dvh-1rem)]! sm:max-h-none! sm:translate-x-0! sm:translate-y-0! content-start">
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>{labels.description}</DialogDescription>
        </DialogHeader>
        {failed ? (
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm text-muted-foreground">{labels.error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                load(items?.length ? (last?.cursor ?? null) : null)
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
              onClick={() => setOpen(false)}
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
            onClick={() => load(last.cursor)}
          >
            {pending ? labels.loading : labels.loadMore}
          </Button>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
