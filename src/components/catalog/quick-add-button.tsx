"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  addTitleByRef,
  refsInLibrary,
  removeFromLibrary,
} from "@/app/_library/actions";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  TitleQuickActions,
  type TitleQuickActionsLabels,
} from "./title-quick-actions";
import type { CatalogRef } from "@/domain/catalog/types";
import type { LibraryStatus } from "@/domain/library/values";
import { cn } from "@/lib/utils";

export type QuickAddLabels = {
  // Nome acessível do botão de adicionar, com `{title}`: "Adicionar {title} à
  // biblioteca".
  add: string;
  // Nome acessível do botão de "Quero ver" (que remove): "Remover {title} de
  // Quero ver".
  remove: string;
  // Nome acessível do sinal das demais situações, com `{title}` e `{status}`:
  // "{title} está em {status}".
  state: string;
  // Textos visíveis: "Quero ver" (adicionar) e o nome de cada situação.
  addShort: string;
  statuses: Record<LibraryStatus, string>;
  // Avisos: "{title} guardado em “Quero ver”", "{title} já está na sua
  // biblioteca", "{title} saiu da biblioteca" e o desfazer.
  added: string;
  alreadyIn: string;
  removed: string;
  undo: string;
  failed: string;
};

// Situação do título na biblioteca de quem busca, como a leitura da busca a
// devolve (`titleId` é o que a remoção precisa).
// `hidden` é o marcador "oculto" da biblioteca, que o menu "⋯" mostra e muda.
export type QuickAddState = {
  status: LibraryStatus;
  titleId: string;
  hidden: boolean;
};

const fill = (text: string, title: string, status = "") =>
  text.replace("{title}", () => title).replace("{status}", () => status);

// Atalho da busca (sugestões e resultados) que mostra a situação do título na
// biblioteca e a ação certa para ela. `variant="icon"` é o botão redondo das
// sugestões; `labeled` traz o texto ao lado (só o ícone abaixo de `sm`, para
// caber em 320px). Três estados:
// - fora da biblioteca: "+" (`Quero ver` no `labeled`) que guarda em Quero ver;
// - em Quero ver: "✓ Quero ver" em botão, que remove (o que o próprio atalho
//   cria, então desfazer o toque custa um clique; #267);
// - Assistindo, Pausado, Abandonado ou Assistido: só o sinal "✓ {situação}",
//   sem ação, para um toque não desfazer o que a pessoa definiu.
// Ocultar, mudar a situação e remover (de qualquer situação) ficam no menu
// "⋯" (`TitleQuickActions`), que o `labeled` mostra ao lado quando recebe
// `menu` (#439); nas sugestões não há menu.
// Sucesso: aviso com "Desfazer" (adicionar → remove; remover → guarda de novo
// em Quero ver). Enquanto a ação roda o botão fica desabilitado.
// Erro: aviso e `role="alert"` para leitor de tela. Sem login a ação responde
// "não autenticado" e o botão leva a `/entrar`. `state` é o que a tela leu
// (`null` = fora da biblioteca, também para visitante); o resultado de uma
// ação o sobrepõe.
export function QuickAddButton({
  target,
  title,
  state = null,
  variant = "icon",
  labels,
  menu,
  className,
}: {
  target: CatalogRef;
  title: string;
  state?: QuickAddState | null;
  // `poster`: círculo escuro sobre o pôster das listas do Descobrir (#1234).
  variant?: "icon" | "labeled" | "poster";
  labels: QuickAddLabels;
  // Textos do menu "⋯"; sem isso não há menu (sugestões).
  menu?: TitleQuickActionsLabels;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // `undefined` = vale o que a tela informou; depois de uma ação, o resultado.
  const [override, setOverride] = useState<QuickAddState | null | undefined>(
    undefined,
  );
  const [error, setError] = useState<string | null>(null);
  // Trava síncrona: o "Desfazer" do aviso chama `add`/`remove` fora do botão.
  // O menu "⋯" usa a mesma, então o botão e o menu nunca agem ao mesmo tempo.
  const busy = useRef(false);
  const [menuPending, setMenuPending] = useState(false);
  // Depois de remover pelo menu, o gatilho some: o foco vai para o "+" que o
  // substitui, em vez de cair no corpo da página.
  const focusAddNext = useRef(false);

  function onMenuChange(next: QuickAddState | null) {
    if (next === null) focusAddNext.current = true;
    setOverride(next);
  }

  // Roda uma ação do menu pela trava (devolve `null` sem rodar se há outra).
  async function exclusive(
    task: () => Promise<boolean>,
  ): Promise<boolean | null> {
    if (busy.current) return null;
    busy.current = true;
    setMenuPending(true);
    try {
      return await task();
    } finally {
      busy.current = false;
      setMenuPending(false);
    }
  }
  const current = override === undefined ? state : override;
  const toastId = `quick-add-${target.mediaType}-${target.externalId}`;

  function fail(message: string) {
    setError(message);
    toast.error(message, { id: toastId });
  }

  // Situação de agora do título, lida do servidor (a da tela pode estar velha:
  // mudada em outra aba depois da leitura). `undefined` = não deu para ler.
  async function readState(): Promise<QuickAddState | null | undefined> {
    const result = await refsInLibrary({ refs: [target] });
    if (!result.ok) return undefined;
    const found = result.value[0];
    return found
      ? { status: found.status, titleId: found.titleId, hidden: found.hidden }
      : null;
  }

  // Guarda em Quero ver.
  function add() {
    if (busy.current) return;
    busy.current = true;
    startTransition(async () => {
      try {
        const result = await addTitleByRef(target);
        if (!result.ok) {
          if (result.error.code === "UNAUTHENTICATED") {
            router.push("/entrar");
            return;
          }
          fail(result.error.message || labels.failed);
          return;
        }
        const { titleId, added } = result.value;
        if (added) {
          setOverride({ status: "watchlist", titleId, hidden: false });
          toast.success(fill(labels.added, title), {
            id: toastId,
            action: { label: labels.undo, onClick: () => remove(titleId) },
          });
        } else {
          // Já estava guardado, talvez em outra situação: mostra a real, sem
          // supor Quero ver (que ofereceria remover o que a pessoa assiste).
          setOverride(
            (await readState()) ?? {
              status: "watchlist",
              titleId,
              hidden: false,
            },
          );
          toast.success(fill(labels.alreadyIn, title), { id: toastId });
        }
      } catch {
        fail(labels.failed);
      } finally {
        busy.current = false;
      }
    });
  }

  // Tira da biblioteca (o progresso e o histórico ficam guardados). Depois de
  // remover, "Desfazer" guarda de novo em Quero ver.
  function remove(titleId: string) {
    if (busy.current) return;
    busy.current = true;
    startTransition(async () => {
      try {
        // Só desfaz o que ainda está em Quero ver: se mudou de situação em
        // outra aba, mostra a atual e não apaga nada.
        const now = await readState();
        if (now && now.status !== "watchlist") {
          setOverride(now);
          return;
        }
        const result = await removeFromLibrary({ titleId });
        if (!result.ok) {
          fail(result.error.message || labels.failed);
          return;
        }
        setOverride(null);
        toast.success(fill(labels.removed, title), {
          id: toastId,
          action: { label: labels.undo, onClick: add },
        });
      } catch {
        fail(labels.failed);
      } finally {
        busy.current = false;
      }
    });
  }

  const showText = variant === "labeled";
  const onPoster = variant === "poster";
  // Alvo de 36px (44px no toque) com um círculo de 32px dentro, que se lê sobre
  // qualquer pôster nos dois temas.
  const disc =
    "flex size-control-sm shrink-0 items-center justify-center rounded-full bg-black/50 text-white";
  const errorNote = error ? (
    <span role="alert" className="sr-only">
      {error}
    </span>
  ) : null;

  // Na biblioteca (qualquer situação): só um sinal (check magenta, sem
  // contorno e sem fundo), não um botão, porque aqui não há ação; o menu "⋯"
  // fica ao lado quando a tela o pede.
  if (current && current.status !== "watchlist") {
    const status = labels.statuses[current.status];
    const label = fill(labels.state, title, status);
    if (onPoster) {
      return (
        <span
          role="img"
          aria-label={label}
          title={label}
          className={cn(
            "flex size-control items-center justify-center pointer-coarse:size-touch",
            className,
          )}
        >
          <span className={disc}>
            <Icon name="check" className="size-5" />
          </span>
        </span>
      );
    }
    const signal = (
      <span
        role="img"
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-1.5 text-sm font-medium text-accent-text",
          showText ? "size-control sm:w-auto sm:px-3.5" : "size-control",
          "pointer-coarse:size-touch",
          !menu && className,
        )}
      >
        <Icon name="check" className="size-5" />
        {showText ? <span className="hidden sm:inline">{status}</span> : null}
      </span>
    );
    if (!menu) return signal;
    return (
      <div className={cn("flex shrink-0 items-center gap-2", className)}>
        {signal}
        <TitleQuickActions
          target={target}
          title={title}
          state={current}
          labels={menu}
          onChange={onMenuChange}
          exclusive={exclusive}
          pending={menuPending}
        />
      </div>
    );
  }

  const inWatchlist = current?.status === "watchlist";
  const name = fill(inWatchlist ? labels.remove : labels.add, title);
  const button = (
    <>
      <Button
        type="button"
        variant={onPoster ? "ghost" : "outline"}
        aria-label={name}
        aria-busy={pending}
        title={name}
        ref={(element) => {
          if (element && focusAddNext.current) {
            focusAddNext.current = false;
            element.focus();
          }
        }}
        disabled={pending || menuPending}
        // Dentro de uma linha clicável (sugestão, resultado): o clique é só
        // do botão.
        onClick={(event) => {
          event.stopPropagation();
          setError(null);
          if (current) remove(current.titleId);
          else add();
        }}
        className={cn(
          // Alvo de 44px no celular.
          "size-control pointer-coarse:size-touch disabled:opacity-100",
          showText &&
            "sm:h-control sm:w-auto sm:gap-1.5 sm:px-3.5 sm:pointer-coarse:h-touch",
          inWatchlist && !onPoster && "text-accent-text",
          onPoster && "p-0 hover:bg-transparent",
          !(inWatchlist && menu) && className,
        )}
      >
        <span className={onPoster ? disc : "contents"}>
          {pending ? (
            <Spinner className="size-5 sm:size-4" />
          ) : (
            <Icon
              name={inWatchlist ? "check" : "add"}
              className="size-5 sm:size-4"
            />
          )}
        </span>
        {showText ? (
          <span className="hidden sm:inline">
            {inWatchlist ? labels.statuses.watchlist : labels.addShort}
          </span>
        ) : null}
      </Button>
      {errorNote}
    </>
  );
  if (!(inWatchlist && menu && current)) return button;
  return (
    <div className={cn("flex shrink-0 items-center gap-2", className)}>
      {button}
      <TitleQuickActions
        target={target}
        title={title}
        state={current}
        labels={menu}
        onChange={onMenuChange}
        exclusive={exclusive}
        pending={menuPending}
      />
    </div>
  );
}
