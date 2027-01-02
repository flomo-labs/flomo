"use client";

import { Icon } from "@/components/icon";
import { TextLink } from "@/components/text-link";
import { Card } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { dismiss, useFirstOpen } from "@/components/use-dismissed";
import type { Notice } from "@/content/notices";

// Aviso dispensável de uma linha, flutuando no rodapé das telas em que faz
// sentido (Biblioteca e o próprio perfil). Mostra o primeiro aviso ainda não
// dispensado. O servidor não sabe o que o navegador guardou, então o aviso só
// aparece depois de a página hidratar: por flutuar, não empurra o conteúdo nem
// pisca em quem já dispensou.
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
      padding="none"
      role="region"
      aria-label={notice.title}
      data-slot="notice-banner"
      // No celular fica acima da barra de baixo, no computador no canto
      // oposto ao dos avisos rápidos.
      data-notice-banner
      className="fixed inset-x-3 bottom-24 z-nav flex items-center gap-3 py-2 pr-2 pl-4 shadow-elevation-2 md:right-auto md:bottom-4 md:left-4 md:w-96"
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
