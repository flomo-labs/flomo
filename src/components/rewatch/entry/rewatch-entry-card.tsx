"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { dismiss, useFirstOpen } from "@/components/use-dismissed";
import { RewatchDisplay } from "../rewatch-display";

export type RewatchEntryLabels = {
  title: string;
  note: string;
  action: string;
  dismiss: string;
};

// Aviso de que o Rewatch do ano está no ar (#1024), no topo de Seguintes. Fica
// até a pessoa dispensar (uma vez por ano) e nunca mostra a insígnia, que é o
// final dos stories. A entrada no Perfil continua depois de dispensado.
export function RewatchEntryCard({
  year,
  labels,
}: {
  year: number;
  labels: RewatchEntryLabels;
}) {
  const id = `rewatch-${year}`;
  if (useFirstOpen([id]) === null) return null;
  return (
    <section
      aria-label={labels.title}
      data-rewatch-tone="pink"
      className="@container grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 rounded-card bg-rewatch p-4 text-rewatch-foreground"
    >
      <RewatchDisplay as="h2" size="sm">
        {labels.title}
      </RewatchDisplay>
      <IconButton
        size="sm"
        aria-label={labels.dismiss}
        onClick={() => dismiss(id)}
        className="col-start-2 row-start-1 justify-self-end text-rewatch-foreground!"
      >
        <Icon name="close" />
      </IconButton>
      <p className="col-start-1 self-center text-sm font-medium">
        {labels.note}
      </p>
      <Button
        variant="secondary"
        size="sm"
        nativeButton={false}
        className="col-start-2 self-center justify-self-end"
        render={<Link href="/rewatch" />}
      >
        {labels.action}
      </Button>
    </section>
  );
}
