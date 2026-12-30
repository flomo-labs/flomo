"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { confirmRecovery } from "./actions";

// Passo antes de entrar pelo link de redefinição (#715): o token só é usado no
// envio, então abrir o link não troca a conta do navegador nem gasta o link
// (leitores de e-mail costumam abrir os endereços sozinhos).
export function ConfirmRecoveryForm({
  tokenHash,
  currentEmail,
}: {
  tokenHash: string;
  currentEmail?: string;
}) {
  const [, action, pending] = useActionState(confirmRecovery, null);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-page-title">Redefinir senha</h1>
      <p className="text-sm text-muted-foreground">
        Continue para criar uma senha nova. Se você não pediu este link, feche
        esta página.
      </p>
      {currentEmail ? (
        <p className="text-sm text-muted-foreground break-words">
          Este navegador está com a conta{" "}
          <strong className="font-semibold">{currentEmail}</strong> aberta.
          Continuar troca pela conta do link.
        </p>
      ) : null}
      <form action={action} className="flex flex-col">
        <input type="hidden" name="tokenHash" value={tokenHash} />
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Abrindo..." : "Continuar"}
        </Button>
      </form>
    </div>
  );
}
