"use client";

import { Icon } from "@/components/icon";
import { TextLink } from "@/components/text-link";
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
      padding="lg"
      role="region"
      aria-label={notice.title}
      className="grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-1"
    >
      <p className="text-sm font-semibold">{notice.title}</p>
      <IconButton
        size="sm"
        aria-label={dismissLabel}
        onClick={() => dismiss(notice.id)}
        className="col-start-2 row-span-2 row-start-1 shrink-0"
      >
        <Icon name="close" />
      </IconButton>
      <p className="col-start-1 text-sm text-muted-foreground">
        {notice.description}
      </p>
      {/* Ação em link, para o aviso não competir com a tela (#1214). */}
      <TextLink
        href={notice.href}
        onClick={() => dismiss(notice.id)}
        className="col-start-1 inline-flex min-h-control-sm items-center justify-self-start text-sm font-semibold no-underline! pointer-coarse:min-h-touch"
      >
        {notice.actionLabel}
      </TextLink>
    </Card>
  );
}
