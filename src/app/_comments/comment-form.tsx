"use client";

import { useId, useState, useTransition } from "react";
import {
  RestrictionLink,
  isRestricted,
} from "@/components/moderation/restriction-feedback";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { COMMENT_MAX_LENGTH } from "@/contracts/comment";
import { editComment, writeComment } from "./actions";

export type CommentFormLabels = {
  body: string;
  placeholder: string;
  spoilers: string;
  // Modelo com {count} e {max}, mostrado perto do limite.
  counter: string;
  submit: string;
  cancel: string;
  failed: string;
};

// O contador só aparece perto do limite, para a linha de ações ficar curta.
const COUNTER_FROM = COMMENT_MAX_LENGTH - 500;

// Formulário de comentário, usado para escrever (`target.titleId`, com
// `seasonId` ou `episodeId` para comentar numa temporada ou episódio) e para
// editar (`target.commentId`). Ao dar certo, o de novo comentário se esvazia e
// `onDone` fecha o de edição.
export function CommentForm({
  target,
  initial,
  onDone,
  onCancel,
  labels,
  initialSpoilers = false,
  autoFocus = false,
}: {
  // Marcação de spoiler com que um comentário novo começa.
  initialSpoilers?: boolean;
  // Abre já focado e com as opções à mostra (folha dos Seguintes, #788).
  autoFocus?: boolean;
  target:
    | { titleId: string; seasonId?: string; episodeId?: string }
    | { commentId: string };
  initial?: { body: string; containsSpoilers: boolean };
  onDone?: () => void;
  onCancel?: () => void;
  labels: CommentFormLabels;
}) {
  const id = useId();
  const [body, setBody] = useState(initial?.body ?? "");
  const [containsSpoilers, setContainsSpoilers] = useState(
    initial?.containsSpoilers ?? initialSpoilers,
  );
  const [error, setError] = useState<string | null>(null);
  const [restricted, setRestricted] = useState(false);
  const [pending, startTransition] = useTransition();
  // Novo comentário: só o campo até ganhar o foco; o resto aparece depois.
  const [focused, setFocused] = useState(autoFocus);
  const expanded = Boolean(initial) || focused || body !== "";
  const length = [...body].length;
  const blank = !/[^\s\u0085]/.test(body);
  const tooLong = length > COMMENT_MAX_LENGTH;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setRestricted(false);
    startTransition(async () => {
      try {
        const result = await ("commentId" in target
          ? editComment({ ...target, body, containsSpoilers })
          : writeComment({ ...target, body, containsSpoilers }));
        if (!result.ok) {
          setError(result.error.message || labels.failed);
          setRestricted(isRestricted(result.error));
          return;
        }
        if (!initial) {
          setBody("");
          setContainsSpoilers(false);
        }
        onDone?.();
      } catch {
        setError(labels.failed);
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <Label className="sr-only" htmlFor={id}>
        {labels.body}
      </Label>
      <Textarea
        id={id}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder={labels.placeholder}
        aria-invalid={tooLong}
        disabled={pending}
        onFocus={() => setFocused(true)}
        // Uma linha, que cresce com o texto até a altura de umas seis.
        className="max-h-40 min-h-control-lg resize-none py-2"
        rows={1}
        autoFocus={autoFocus}
      />
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
          {restricted ? <RestrictionLink /> : null}
        </p>
      ) : null}
      <div
        hidden={!expanded}
        className="flex flex-wrap items-center gap-x-3 gap-y-2 [&[hidden]]:hidden"
      >
        <Label className="mr-auto gap-2 font-normal">
          <Checkbox
            checked={containsSpoilers}
            onCheckedChange={setContainsSpoilers}
            disabled={pending}
          />
          {labels.spoilers}
        </Label>
        {length >= COUNTER_FROM ? (
          <span
            className={
              tooLong
                ? "text-sm text-destructive"
                : "text-sm text-muted-foreground"
            }
          >
            {labels.counter
              .replace("{count}", String(length))
              .replace("{max}", String(COMMENT_MAX_LENGTH))}
          </span>
        ) : null}
        {onCancel ? (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={onCancel}
          >
            {labels.cancel}
          </Button>
        ) : null}
        <Button type="submit" disabled={pending || blank || tooLong}>
          {labels.submit}
        </Button>
      </div>
    </form>
  );
}
