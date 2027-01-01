"use client";

import { Icon } from "@/components/icon";
import { TextLink } from "@/components/text-link";
import { Card } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { dismiss, useFirstOpen } from "@/components/use-dismissed";
import type { Notice } from "@/content/notices";
import { cn } from "@/lib/utils";

// Aviso dispensável de uma linha, no topo das telas do app (no próprio perfil,
// abaixo dos números). Mostra o primeiro aviso ainda
// não dispensado. O servidor não sabe o que o navegador guardou, então o
// aviso só aparece depois de a página hidratar e não pisca em quem já
// dispensou.
export function NoticeBanner({
  notices,
  dismissLabel,
  slot,
  className,
}: {
  notices: readonly Notice[];
  dismissLabel: string;
  // Lugar do aviso, para o layout esconder o seu quando a tela já o mostra.
  slot: "layout-notice" | "inline-notice";
  className?: string;
}) {
  const open = useFirstOpen(notices.map((n) => n.id));
  const notice = notices.find((n) => n.id === open);
  if (!notice) return null;

  return (
    <Card
      padding="none"
      role="region"
      aria-label={notice.title}
      data-slot={slot}
      className={cn("flex items-center gap-3 py-2 pr-2 pl-4", className)}
    >
      <p className="min-w-0 flex-1 text-sm font-medium">{notice.title}</p>
      {/* Ação em link, para o aviso não competir com a tela (#1214). */}
      <TextLink
        href={notice.href}
        onClick={() => dismiss(notice.id)}
        className="inline-flex min-h-control-sm shrink-0 items-center text-sm font-semibold no-underline! pointer-coarse:min-h-touch"
      >
        {notice.actionLabel}
      </TextLink>
      <IconButton
        size="sm"
        aria-label={dismissLabel}
        onClick={() => dismiss(notice.id)}
        className="shrink-0"
      >
        <Icon name="close" />
      </IconButton>
    </Card>
  );
}
