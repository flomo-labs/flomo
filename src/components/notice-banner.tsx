"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { dismiss, useFirstOpen } from "@/components/use-dismissed";
import type { Notice } from "@/content/notices";

// Banner dispensável no topo das telas do app. Mostra o primeiro aviso ainda
// não dispensado. O servidor não sabe o que o navegador guardou, então o
// aviso só aparece depois de a página hidratar e não pisca em quem já
// dispensou.
export function NoticeBanner({
  notices,
  dismissLabel,
}: {
  notices: readonly Notice[];
  dismissLabel: string;
}) {
  const open = useFirstOpen(notices.map((n) => n.id));
  const notice = notices.find((n) => n.id === open);
  if (!notice) return null;

  return (
    <Card
      variant="highlight"
      padding="lg"
      role="region"
      aria-label={notice.title}
      className="grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-3 md:gap-y-2"
    >
      <p className="font-semibold">{notice.title}</p>
      <IconButton
        size="sm"
        aria-label={dismissLabel}
        onClick={() => dismiss(notice.id)}
        className="col-start-2 row-start-1 shrink-0 justify-self-end"
      >
        <Icon name="close" />
      </IconButton>
      {/* Celular: texto na largura toda e botão ocupando a base do card.
          Desktop: texto à esquerda e botão do outro lado, embaixo do "x". */}
      <p className="col-span-2 text-sm text-muted-foreground md:col-span-1 md:row-start-2">
        {notice.description}
      </p>
      <Button
        size="sm"
        nativeButton={false}
        className="col-span-2 w-full text-primary-foreground! md:col-span-1 md:col-start-2 md:row-start-2 md:self-end md:w-auto"
        render={<Link href={notice.href} onClick={() => dismiss(notice.id)} />}
      >
        {notice.actionLabel}
      </Button>
    </Card>
  );
}
