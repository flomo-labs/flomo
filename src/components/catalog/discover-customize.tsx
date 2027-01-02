"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  resetDiscoverPreferencesAction,
  saveDiscoverPreferencesAction,
} from "@/app/_catalog/discover-preferences-actions";
import {
  DiscoverListEditor,
  type DiscoverListEditorLabels,
} from "@/components/catalog/discover-list-editor";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import {
  DISCOVER_LIST_IDS,
  type DiscoverListId,
  type DiscoverPreferences,
} from "@/contracts/discover-preferences";
import { mergeListOrder } from "@/lib/discover-lists";

export type DiscoverCustomizeLabels = {
  open: string;
  title: string;
  description: string;
  close: string;
  cancel: string;
  done: string;
  restore: string;
  failed: string;
  list: DiscoverListEditorLabels;
};

// Botão "Personalizar" e a folha (janela no computador) com a ordem e as listas
// do Descobrir (#113). Nada é gravado antes de "Concluir".
export function DiscoverCustomize({
  preferences,
  available,
  names,
  labels,
}: {
  preferences: DiscoverPreferences;
  // Listas que a pessoa pode ter, na ordem padrão.
  available: DiscoverListId[];
  names: Record<DiscoverListId, string>;
  labels: DiscoverCustomizeLabels;
}) {
  const [open, setOpen] = useState(false);
  const [order, setOrder] = useState<DiscoverListId[]>([]);
  const [hidden, setHidden] = useState<DiscoverListId[]>([]);
  // "Restaurar padrão" sem outra mudança depois: apaga a preferência.
  const [restored, setRestored] = useState(false);
  const [saving, startSaving] = useTransition();

  function onOpenChange(next: boolean) {
    if (next) {
      setOrder(preferences.order.filter((id) => available.includes(id)));
      setHidden(preferences.hidden);
      setRestored(false);
    }
    setOpen(next);
  }

  function done() {
    startSaving(async () => {
      try {
        const result = restored
          ? await resetDiscoverPreferencesAction()
          : await saveDiscoverPreferencesAction({
              order: mergeListOrder(preferences.order, order),
              hidden,
            });
        if (result.ok) setOpen(false);
        else toast.error(labels.failed);
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="lg"
        // No celular só o ícone, para caber na linha do título.
        aria-label={labels.open}
        className="max-md:w-control-lg max-md:px-0 max-md:pointer-coarse:w-touch"
        onClick={() => onOpenChange(true)}
      >
        <Icon name="swapVertical" />
        <span className="max-md:hidden">{labels.open}</span>
      </Button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md!">
          <DialogHeader closeLabel={labels.close}>
            <DialogTitle>{labels.title}</DialogTitle>
            <DialogDescription>{labels.description}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <DiscoverListEditor
              order={order}
              hidden={hidden}
              names={names}
              labels={labels.list}
              onOrderChange={(next) => {
                setOrder(next);
                setRestored(false);
              }}
              onHiddenChange={(next) => {
                setHidden(next);
                setRestored(false);
              }}
            />
            <Button
              type="button"
              variant="ghost"
              className="text-accent-text!"
              onClick={() => {
                setOrder(
                  DISCOVER_LIST_IDS.filter((id) => available.includes(id)),
                );
                setHidden([]);
                setRestored(true);
              }}
            >
              {labels.restore}
            </Button>
          </DialogBody>
          <DialogFooter layout="bar">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setOpen(false)}
            >
              {labels.cancel}
            </Button>
            <Button type="button" size="lg" disabled={saving} onClick={done}>
              {saving ? <Spinner aria-hidden /> : null}
              {labels.done}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
