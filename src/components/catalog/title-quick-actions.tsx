"use client";

import { toast } from "sonner";
import {
  addTitleByRef,
  changeTitleHidden,
  changeTitleStatus,
  removeFromLibrary,
} from "@/app/_library/actions";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import type { CatalogRef } from "@/domain/catalog/types";
import type { LibraryStatus } from "@/domain/library/values";
import { cn } from "@/lib/utils";

export type TitleQuickActionsLabels = {
  // Nome acessível do gatilho, com `{title}`: "Mais ações para {title}".
  trigger: string;
  // Cabeçalho do menu, com `{status}`: "Situação: {status}".
  current: string;
  hide: string;
  unhide: string;
  // Itens de situação: Pausado e Abandonado (as demais não se escolhem à mão).
  paused: string;
  dropped: string;
  remove: string;
  // Nome de cada situação, para o aviso.
  statuses: Record<LibraryStatus, string>;
  // Avisos, com `{title}` e `{status}`.
  hidden: string;
  unhidden: string;
  statusChanged: string;
  removed: string;
  undo: string;
  failed: string;
};

// O que a tela sabe do título na biblioteca (mesmo formato do
// `QuickAddButton`).
export type TitleQuickActionsState = {
  status: LibraryStatus;
  titleId: string;
  hidden: boolean;
};

const fill = (text: string, title: string, status = "") =>
  text.replace("{title}", () => title).replace("{status}", () => status);

// Situações que o servidor aceita escolher à mão (Assistido vem de marcar o
// que foi visto), logo as únicas que o "Desfazer" consegue devolver.
const isManual = (status: LibraryStatus) => status !== "watched";

// Menu "⋯" de ações rápidas de um título que já está na biblioteca, com as
// mesmas ações do diálogo da página do título: Ocultar da lista (ou Mostrar de
// novo), Pausado, Abandonado e, separado no fim, Remover da biblioteca. A
// situação atual aparece no cabeçalho e marcada em Pausado ou Abandonado.
// Assistindo e Assistido não são itens: vêm de marcar o que foi visto.
// Sucesso: aviso com "Desfazer", que devolve a situação e o oculto de antes
// (de Assistido não dá para devolver, então esse aviso vem sem "Desfazer").
// `onChange` leva à tela o estado novo (`null` = saiu da biblioteca).
export function TitleQuickActions({
  target,
  title,
  state,
  labels,
  onChange,
  exclusive,
  pending,
  className,
}: {
  target: CatalogRef;
  title: string;
  state: TitleQuickActionsState;
  labels: TitleQuickActionsLabels;
  onChange: (next: TitleQuickActionsState | null) => void;
  // Trava do dono do menu: o botão de situação ao lado usa a mesma, para uma
  // ação não começar com outra em andamento (o "Desfazer" dos avisos também
  // passa por ela). Devolve `null` sem rodar quando já há outra em andamento.
  exclusive: (task: () => Promise<boolean>) => Promise<boolean | null>;
  // Há uma ação rodando (do menu).
  pending: boolean;
  className?: string;
}) {
  const toastId = `quick-actions-${target.mediaType}-${target.externalId}`;
  const { titleId } = state;

  function fail() {
    toast.error(labels.failed, { id: toastId });
  }

  // Roda uma ação pela trava do dono do menu (nunca duas ao mesmo tempo);
  // `false` = não deu certo (o aviso de erro sai aqui) ou havia outra ação em
  // andamento (nada acontece).
  async function guarded(task: () => Promise<boolean>): Promise<boolean> {
    try {
      const done = await exclusive(task);
      if (done === null) return false;
      if (!done) fail();
      return done;
    } catch {
      fail();
      return false;
    }
  }

  const setHidden = (previous: TitleQuickActionsState, hidden: boolean) =>
    guarded(async () => {
      const result = await changeTitleHidden({ titleId, hidden });
      if (!result.ok) return false;
      onChange({ ...previous, hidden });
      toast.success(fill(hidden ? labels.hidden : labels.unhidden, title), {
        id: toastId,
        action: {
          label: labels.undo,
          onClick: () => void setHidden({ ...previous, hidden }, !hidden),
        },
      });
      return true;
    });

  const setStatus = (
    previous: TitleQuickActionsState,
    status: "paused" | "dropped" | "watchlist" | "watching",
    undoable: boolean,
  ) =>
    guarded(async () => {
      const result = await changeTitleStatus({ titleId, status });
      if (!result.ok) return false;
      const next = { ...previous, status };
      onChange(next);
      toast.success(
        fill(labels.statusChanged, title, labels.statuses[status]),
        {
          id: toastId,
          action:
            undoable && isManual(previous.status)
              ? {
                  label: labels.undo,
                  onClick: () =>
                    void setStatus(
                      next,
                      previous.status as
                        | "watchlist"
                        | "watching"
                        | "paused"
                        | "dropped",
                      false,
                    ),
                }
              : undefined,
        },
      );
      return true;
    });

  // Tira da biblioteca (o progresso e o histórico ficam guardados). "Desfazer"
  // guarda de novo e devolve a situação e o oculto de antes.
  const remove = (previous: TitleQuickActionsState) =>
    guarded(async () => {
      const result = await removeFromLibrary({ titleId });
      if (!result.ok) return false;
      onChange(null);
      toast.success(fill(labels.removed, title), {
        id: toastId,
        action: isManual(previous.status)
          ? { label: labels.undo, onClick: () => void restore(previous) }
          : undefined,
      });
      return true;
    });

  const restore = (previous: TitleQuickActionsState) =>
    guarded(async () => {
      const added = await addTitleByRef(target);
      if (!added.ok) return false;
      const id = added.value.titleId;
      if (previous.status !== "watchlist") {
        const status = await changeTitleStatus({
          titleId: id,
          status: previous.status,
        });
        if (!status.ok) return false;
      }
      if (previous.hidden) {
        const hidden = await changeTitleHidden({ titleId: id, hidden: true });
        if (!hidden.ok) return false;
      }
      onChange({ ...previous, titleId: id });
      return true;
    });

  const name = fill(labels.trigger, title);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            aria-label={name}
            title={name}
            // Sem `disabled`: o menu devolve o foco ao gatilho ao fechar, e um
            // botão desabilitado o perderia (teclado e leitor de tela). Uma
            // ação nova enquanto outra roda é ignorada pela trava.
            aria-busy={pending}
            // Dentro de uma linha clicável (resultado): o clique é só do menu.
            onClick={(event) => event.stopPropagation()}
            className={cn(
              // Alvo de 44px no toque.
              "size-control pointer-coarse:size-touch",
              className,
            )}
          />
        }
      >
        {pending ? (
          <Spinner className="size-5 sm:size-4" />
        ) : (
          <Icon name="ellipsisHorizontal" className="size-5 sm:size-4" />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-auto min-w-56 max-w-[calc(100vw-1rem)]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            {fill(labels.current, title, labels.statuses[state.status])}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuItem
          onClick={() => void setHidden(state, !state.hidden)}
          className="pointer-coarse:min-h-touch"
        >
          {state.hidden ? labels.unhide : labels.hide}
        </DropdownMenuItem>
        <DropdownMenuRadioGroup
          value={state.status}
          onValueChange={(value) => {
            if (value !== state.status) {
              void setStatus(state, value as "paused" | "dropped", true);
            }
          }}
        >
          <DropdownMenuRadioItem value="paused">
            {labels.paused}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dropped">
            {labels.dropped}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => void remove(state)}
          className="pointer-coarse:min-h-touch"
        >
          {labels.remove}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
