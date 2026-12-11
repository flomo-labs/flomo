"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import type { Notice } from "@/content/notices";

// "Já dispensou o aviso?" guardado só no navegador (localStorage), por aviso,
// sem conta (mesmo padrão do selo do roadmap). Se o armazenamento falhar (aba
// anônima, dados bloqueados), o aviso aparece de novo a cada visita: um aviso
// de privacidade não deve sumir sem a pessoa ter visto. Na mesma página, o que
// foi dispensado fica também em memória.
const keyOf = (id: string) => `flomo:aviso-dispensado:${id}`;
const EVENT = "flomo:aviso-dispensado";
const inMemory = new Set<string>();

function isDismissed(id: string): boolean {
  if (inMemory.has(id)) return true;
  try {
    return window.localStorage.getItem(keyOf(id)) !== null;
  } catch {
    return false;
  }
}

function remember(id: string) {
  inMemory.add(id);
  try {
    window.localStorage.setItem(keyOf(id), "1");
  } catch {
    // Sem armazenamento: o aviso só some até a página recarregar.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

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
  // Lista (em texto, para o snapshot ser estável) dos avisos ainda abertos;
  // nulo no servidor e na hidratação.
  const open = useSyncExternalStore(
    subscribe,
    () =>
      notices
        .filter((n) => !isDismissed(n.id))
        .map((n) => n.id)
        .join(","),
    () => null,
  );
  if (!open) return null;
  const notice = notices.find((n) => n.id === open.split(",")[0]);
  if (!notice) return null;

  function dismiss() {
    remember(notice!.id);
  }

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
        onClick={dismiss}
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
        render={<Link href={notice.href} onClick={dismiss} />}
      >
        {notice.actionLabel}
      </Button>
    </Card>
  );
}
