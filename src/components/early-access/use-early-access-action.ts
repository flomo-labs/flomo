"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { Result } from "@/domain/result";

// Roda uma Server Action do acesso antecipado: bloqueia cliques repetidos,
// mostra o erro (mensagem pt-BR do caso de uso) em `toast` e devolve o
// resultado. Usado por todos os blocos da administração.
export function useEarlyAccessAction(failedLabel: string) {
  const [pending, startTransition] = useTransition();

  function run<T>(
    action: () => Promise<Result<T, string>>,
    onSuccess?: (value: T) => void,
    onError?: (code: string) => boolean,
  ) {
    if (pending) return;
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) {
          onSuccess?.(result.value);
          return;
        }
        // `onError` devolve true quando já tratou o erro por conta própria.
        if (onError?.(result.error.code)) return;
        toast.error(result.error.message || failedLabel);
      } catch {
        toast.error(failedLabel);
      }
    });
  }

  return { pending, run };
}
