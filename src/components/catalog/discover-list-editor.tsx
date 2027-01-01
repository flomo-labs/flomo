"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { IconButton } from "@/components/ui/icon-button";
import { ListGroup } from "@/components/ui/list-group";
import { Switch } from "@/components/ui/switch";
import type { DiscoverListId } from "@/contracts/discover-preferences";
import { moveList } from "@/lib/discover-lists";
import { cn } from "@/lib/utils";

export type DiscoverListEditorLabels = {
  // Com "{list}" no lugar do nome.
  show: string;
  up: string;
  down: string;
  // Com "{list}", "{position}" e "{total}".
  position: string;
};

// Linhas do Personalizar (#113): arrastar pela alça ou mover pelas setas, e um
// interruptor que mostra ou oculta. As setas são o caminho de teclado e leitor
// de tela, então a alça fica fora da árvore de acessibilidade.
export function DiscoverListEditor({
  order,
  hidden,
  names,
  labels,
  onOrderChange,
  onHiddenChange,
}: {
  order: DiscoverListId[];
  hidden: DiscoverListId[];
  names: Record<DiscoverListId, string>;
  labels: DiscoverListEditorLabels;
  onOrderChange: (order: DiscoverListId[]) => void;
  onHiddenChange: (hidden: DiscoverListId[]) => void;
}) {
  const [dragging, setDragging] = useState<DiscoverListId | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const rows = useRef(new Map<DiscoverListId, HTMLLIElement>());

  // Os ouvintes ficam na janela: a linha muda de lugar no DOM durante o arrasto
  // e perderia a captura do ponteiro.
  useEffect(() => {
    if (!dragging) return;
    function move(event: PointerEvent) {
      const to = order.filter((id) => {
        if (id === dragging) return false;
        const box = rows.current.get(id)?.getBoundingClientRect();
        return box ? box.top + box.height / 2 < event.clientY : false;
      }).length;
      if (order.indexOf(dragging!) !== to) {
        onOrderChange(moveList(order, dragging!, to));
      }
    }
    const stop = () => setDragging(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [dragging, order, onOrderChange]);

  function step(id: DiscoverListId, to: number) {
    onOrderChange(moveList(order, id, to));
    setAnnouncement(
      labels.position
        .replace("{list}", () => names[id])
        .replace("{position}", String(to + 1))
        .replace("{total}", String(order.length)),
    );
  }

  return (
    <>
      <ListGroup render={<ul />}>
        {order.map((id, index) => (
          <li
            key={id}
            ref={(node) => {
              if (node) rows.current.set(id, node);
              else rows.current.delete(id);
            }}
            className={cn(
              "flex min-h-13 items-center gap-1 py-1 pr-3 [--list-inset:--spacing(12)]",
              dragging === id && "bg-muted",
            )}
          >
            <span
              aria-hidden
              onPointerDown={(event) => {
                event.preventDefault();
                setDragging(id);
              }}
              className="flex size-touch shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground"
            >
              <Icon name="reorderTwo" className="size-5" />
            </span>
            <span className="min-w-0 flex-1 break-words">{names[id]}</span>
            <IconButton
              type="button"
              tone="plain"
              size="sm"
              aria-label={labels.up.replace("{list}", () => names[id])}
              disabled={index === 0}
              focusableWhenDisabled
              className="data-disabled:opacity-40"
              onClick={() => step(id, index - 1)}
            >
              <Icon name="arrowUp" />
            </IconButton>
            <IconButton
              type="button"
              tone="plain"
              size="sm"
              aria-label={labels.down.replace("{list}", () => names[id])}
              disabled={index === order.length - 1}
              focusableWhenDisabled
              className="data-disabled:opacity-40"
              onClick={() => step(id, index + 1)}
            >
              <Icon name="arrowUp" className="rotate-180" />
            </IconButton>
            <Switch
              className="ml-2"
              aria-label={labels.show.replace("{list}", () => names[id])}
              checked={!hidden.includes(id)}
              onCheckedChange={(checked) =>
                onHiddenChange(
                  checked
                    ? hidden.filter((item) => item !== id)
                    : [...hidden, id],
                )
              }
            />
          </li>
        ))}
      </ListGroup>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
