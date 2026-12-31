"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  loadTitleCategory,
  setTitleCategory,
} from "@/app/_catalog/category-correction-actions";
import {
  CorrectionDialog,
  type CorrectionDialogLabels,
} from "@/components/catalog/correction-dialog";
import { FilterOptionRow } from "@/components/catalog/filter-option-row";
import type { TitleCategory } from "@/contracts/catalog";
import type { TitleCategoryOptions } from "@/domain/catalog/category-corrections";

export type CategoryCorrectionLabels = CorrectionDialogLabels & {
  item: string;
  names: Record<TitleCategory, string>;
  automatic: string;
  // Aviso de sucesso, com "{category}" no lugar do nome.
  savedToast: string;
  undo: string;
  failed: string;
};

const TOAST_ID = "category-correction";

// Correção de categoria por quem administra (#92): uma escolha só, gravada na
// hora, com aviso e "Desfazer". Quem abre é o menu "⋯" do título.
export function CategoryCorrectionDialog({
  titleId,
  open,
  onOpenChange,
  labels,
}: {
  titleId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labels: CategoryCorrectionLabels;
}) {
  const [state, setState] = useState<TitleCategoryOptions | null>(null);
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
    loadTitleCategory(titleId)
      .then((result) => {
        if (cancelled) return;
        if (result.ok) setState(result.value);
        setLoadFailed(!result.ok);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, titleId, attempt]);

  const current = state?.correction ?? state?.automatic ?? null;

  async function save(category: TitleCategory, previous: TitleCategory | null) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const result = await setTitleCategory({ titleId, category });
      if (!result.ok) {
        toast.error(labels.failed, { id: TOAST_ID });
        return;
      }
      setState((s) =>
        s
          ? { ...s, correction: category === s.automatic ? null : category }
          : s,
      );
      toast.success(
        labels.savedToast.replace("{category}", () => labels.names[category]),
        {
          id: TOAST_ID,
          action: previous
            ? {
                label: labels.undo,
                onClick: () => void save(previous, category),
              }
            : undefined,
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
    <CorrectionDialog
      open={open}
      onOpenChange={onOpenChange}
      labels={labels}
      loading={state === null}
      loadFailed={loadFailed}
      onRetry={() => {
        setLoadFailed(false);
        setAttempt((n) => n + 1);
      }}
    >
      <div role="radiogroup" aria-label={labels.title} className="grid">
        {state?.options.map((category) => (
          <FilterOptionRow
            key={category}
            role="radio"
            selected={category === current}
            disabled={saving}
            onClick={() => {
              if (category !== current) void save(category, current);
            }}
          >
            {labels.names[category]}
            {category === state.automatic ? (
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                {labels.automatic}
              </span>
            ) : null}
          </FilterOptionRow>
        ))}
      </div>
    </CorrectionDialog>
  );
}
