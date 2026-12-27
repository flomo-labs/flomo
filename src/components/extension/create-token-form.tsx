"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { createToken } from "@/app/_extension/actions";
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
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export type CreateTokenLabels = {
  nameLabel: string;
  nameHint: string;
  create: string;
  createdTitle: string;
  createdDescription: string;
  tokenLabel: string;
  copy: string;
  copied: string;
  copyFailed: string;
  done: string;
  failed: string;
};

// Gera um token da extensão. O valor só existe na resposta da criação: fica no
// diálogo até a pessoa fechar, e toque fora dele não fecha.
export function CreateTokenForm({ labels }: { labels: CreateTokenLabels }) {
  const id = useId();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function create() {
    if (pending || name.trim() === "") return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await createToken({ name });
        if (!result.ok) {
          setError(result.error.message || labels.failed);
          return;
        }
        setToken(result.value.token);
        setName("");
      } catch {
        setError(labels.failed);
      }
    });
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(labels.copied);
    } catch {
      toast.error(labels.copyFailed);
    }
  }

  return (
    <>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <FormField
          id={`${id}-name`}
          label={labels.nameLabel}
          hint={labels.nameHint}
          error={error}
        >
          {(control) => (
            <Input
              {...control}
              value={name}
              maxLength={40}
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </FormField>
        <Button
          type="submit"
          size="lg"
          className="self-start"
          disabled={pending || name.trim() === ""}
        >
          {pending ? <Spinner /> : null}
          {labels.create}
        </Button>
      </form>

      <Dialog
        open={token !== null}
        onOpenChange={(open) => !open && setToken(null)}
        disablePointerDismissal
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{labels.createdTitle}</DialogTitle>
            <DialogDescription>{labels.createdDescription}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <code
              aria-label={labels.tokenLabel}
              className="rounded-card bg-field-fill p-3 text-sm break-all select-all"
            >
              {token}
            </code>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToken(null)}>
              {labels.done}
            </Button>
            <Button onClick={() => token && copy(token)}>{labels.copy}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
