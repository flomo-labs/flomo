"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogBody,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { SignInMethod } from "@/domain/account/ports";
import { ReauthPanel } from "./reauth-panel";
import { deleteOwnAccount, type DeleteAccountFormState } from "./actions";

type Props = {
  // Formas de entrar da conta: decide se a nova entrada pede senha, Google
  // ou as duas.
  methods: SignInMethod[];
  // O que a pessoa digita para confirmar: o próprio @handle ou, com o handle
  // ainda provisório, a palavra "excluir".
  confirmWord: string;
  // Volta da nova entrada: abre já pedindo a confirmação.
  defaultOpen?: boolean;
  // Para onde a nova entrada devolve a pessoa.
  returnPath: string;
};

// Exclusão da própria conta (#73): confirmação digitada e, se a entrada for
// antiga (REAUTH_REQUIRED), nova entrada antes de apagar: senha para quem tem
// e-mail e Google para quem tem Google (#200).
export function DeleteAccountDialog({
  methods,
  confirmWord,
  defaultOpen = false,
  returnPath,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [typed, setTyped] = useState("");
  const [state, setState] = useState<DeleteAccountFormState>({});
  const [pending, startTransition] = useTransition();
  const needsReauth = state.error?.code === "REAUTH_REQUIRED";
  const confirmed =
    typed.trim().toLowerCase().replace(/^@/, "") === confirmWord.toLowerCase();

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setTyped("");
      setState({});
    }
  }

  function confirm() {
    startTransition(async () => {
      // Com sucesso a ação redireciona para a landing e não volta.
      setState(await deleteOwnAccount());
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button variant="destructive" />}>
        Excluir conta
      </DialogTrigger>
      <DialogContent className={needsReauth ? "sm:max-w-md!" : undefined}>
        {needsReauth ? (
          <ReauthPanel
            methods={methods}
            subject="a exclusão"
            fieldId="senha-exclusao"
            returnPath={returnPath}
            onReauthenticated={async () => {
              // Com sucesso a ação redireciona para a landing e não volta.
              setState(await deleteOwnAccount());
            }}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Excluir sua conta?</DialogTitle>
              <DialogDescription>
                Perfil, biblioteca, progresso, histórico, notas e comentários
                serão apagados. Não dá para desfazer.
              </DialogDescription>
            </DialogHeader>
            <DialogBody>
              <FormField
                id="confirmar-exclusao"
                label={
                  <>
                    Para confirmar, digite{" "}
                    <strong className="font-semibold">{confirmWord}</strong>
                  </>
                }
                error={state.error?.message}
              >
                {(control) => (
                  <Input
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    {...control}
                  />
                )}
              </FormField>
            </DialogBody>
            <DialogFooter layout="confirm">
              <Button
                variant="outline"
                className="rounded-full"
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={!confirmed || pending}
                onClick={confirm}
              >
                {pending ? "Excluindo…" : "Excluir conta definitivamente"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
