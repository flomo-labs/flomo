"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { WatchCircleButton } from "./watch-circle-button";
import { markEpisode, markMovie } from "./actions";

export type QuickMarkTarget =
  { kind: "episode"; episodeId: string } | { kind: "movie"; titleId: string };

// Marca só este item como assistido, sem perguntar sobre episódios
// anteriores: na fila "Seguintes" o episódio é, por definição, o seguinte ao
// mais avançado que o usuário viu. Enquanto marca, o círculo fica magenta com
// um indicador (girando; parado com `prefers-reduced-motion`). Sem aviso no
// canto: quem usa segura a linha desde `onStart` e mostra `done` (check
// magenta) em `onMarked`, que só vem quando o carregamento terminou (a ação
// respondeu e a lista nova já chegou). Com erro, `onFailed` solta a linha e a
// mensagem fica embaixo do botão.
export function QuickMark({
  target,
  label,
  failed,
  done = false,
  text,
  onStart,
  onMarked,
  onFailed,
}: {
  target: QuickMarkTarget;
  label: string;
  failed: string;
  done?: boolean;
  // Com texto, o botão é o grande do destaque de Seguintes, e não o círculo.
  text?: { idle: string; done: string };
  onStart?: () => void;
  onMarked?: () => void;
  onFailed?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // A ação responde antes de a lista nova chegar; o carregamento só acaba
  // quando `pending` volta a falso. Até lá, o sucesso fica guardado aqui.
  const succeeded = useRef(false);
  useEffect(() => {
    if (!pending && succeeded.current) {
      succeeded.current = false;
      onMarked?.();
    }
  }, [pending, onMarked]);

  function mark() {
    setError(null);
    onStart?.();
    startTransition(async () => {
      try {
        const result =
          target.kind === "episode"
            ? await markEpisode({ episodeId: target.episodeId })
            : await markMovie({ titleId: target.titleId });
        if (!result.ok) {
          setError(result.error.message || failed);
          onFailed?.();
          return;
        }
        succeeded.current = true;
      } catch {
        setError(failed);
        onFailed?.();
      }
    });
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-1",
        text ? "items-stretch" : "items-end",
      )}
    >
      {text ? (
        <Button
          type="button"
          size="lg"
          aria-label={label}
          aria-busy={pending || undefined}
          className={cn(
            "w-full disabled:opacity-100",
            (pending || done) && "bg-success! text-success-foreground!",
          )}
          disabled={pending || done}
          onClick={mark}
        >
          {pending ? (
            <Spinner className="size-5" />
          ) : (
            <Icon name="check" filled={done} aria-hidden className="size-5" />
          )}
          {done ? text.done : text.idle}
        </Button>
      ) : (
        <WatchCircleButton
          label={label}
          watched={done}
          busy={pending}
          className="disabled:opacity-100"
          disabled={pending || done}
          onClick={mark}
        />
      )}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
