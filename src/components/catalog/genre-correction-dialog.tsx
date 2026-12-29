"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  loadTitleGenres,
  setTitleGenre,
} from "@/app/_catalog/genre-correction-actions";
import { FilterOptionRow } from "@/components/catalog/filter-option-row";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import type { TitleGenre } from "@/domain/catalog/genre-corrections";

export type GenreCorrectionLabels = {
  item: string;
  title: string;
  hint: string;
  close: string;
  loading: string;
  loadFailed: string;
  retry: string;
  added: string;
  removed: string;
  // Avisos de sucesso, com "{genre}" no lugar do nome.
  addedToast: string;
  removedToast: string;
  undo: string;
  failed: string;
};

const TOAST_ID = "genre-correction";

// Correção de gêneros por quem administra (#469): a lista de gêneros do
// catálogo, marcados os que valem para o título. Cada toque grava na hora, com
// aviso e "Desfazer". Quem abre é o menu "⋯" do cabeçalho do título.
export function GenreCorrectionDialog({
  titleId,
  open,
  onOpenChange,
  labels,
}: {
  titleId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labels: GenreCorrectionLabels;
}) {
  const [genres, setGenres] = useState<TitleGenre[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  // Muda no "Tentar de novo", para ler outra vez.
  const [attempt, setAttempt] = useState(0);
  // Uma gravação por vez, inclusive a pedida pelo "Desfazer" do aviso.
  const busy = useRef(false);

  // Lê a cada abertura: outra pessoa pode ter corrigido nesse meio tempo.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    loadTitleGenres(titleId)
      .then((result) => {
        if (cancelled) return;
        if (result.ok) setGenres(result.value.genres);
        setLoadFailed(!result.ok);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, titleId, attempt]);

  async function save(genre: TitleGenre, present: boolean) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const result = await setTitleGenre({
        titleId,
        genreId: genre.genreId,
        present,
      });
      if (!result.ok) {
        toast.error(labels.failed, { id: TOAST_ID });
        return;
      }
      setGenres(
        (current) =>
          current?.map((g) =>
            g.genreId === genre.genreId ? { ...g, present } : g,
          ) ?? null,
      );
      const message = present ? labels.addedToast : labels.removedToast;
      toast.success(
        message.replace("{genre}", () => genre.name),
        {
          id: TOAST_ID,
          action: {
            label: labels.undo,
            onClick: () => void save(genre, !present),
          },
        },
      );
    } catch {
      toast.error(labels.failed, { id: TOAST_ID });
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader closeLabel={labels.close}>
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>{labels.hint}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          {loadFailed ? (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <p>{labels.loadFailed}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setLoadFailed(false);
                  setAttempt((n) => n + 1);
                }}
              >
                {labels.retry}
              </Button>
            </div>
          ) : genres === null ? (
            <div className="flex justify-center py-6">
              <Spinner aria-label={labels.loading} />
            </div>
          ) : (
            <div role="group" aria-label={labels.title} className="grid">
              {genres.map((genre) => (
                <FilterOptionRow
                  key={genre.genreId}
                  role="checkbox"
                  selected={genre.present}
                  disabled={saving}
                  onClick={() => void save(genre, !genre.present)}
                >
                  {genre.name}
                  {genre.present !== genre.fromProvider ? (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {genre.present ? labels.added : labels.removed}
                    </span>
                  ) : null}
                </FilterOptionRow>
              ))}
            </div>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
