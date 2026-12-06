"use client";

import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";

// Barra de progresso da importação (#224). Anuncia a etapa para leitor de
// tela; `waiting` avisa que o servidor pediu uma pausa curta.
export function ImportProgress({
  label,
  done,
  total,
  waiting = false,
}: {
  label: string;
  done: number;
  total: number;
  waiting?: boolean;
}) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-2" role="status" aria-live="polite">
      <Progress value={percent} className="gap-2">
        <ProgressLabel>{label}</ProgressLabel>
        <ProgressValue />
      </Progress>
      <p className="text-xs text-muted-foreground">
        {waiting
          ? "Aguardando alguns segundos para não sobrecarregar o catálogo. Continua sozinho."
          : `${done} de ${total} itens`}
      </p>
      <p className="text-xs text-muted-foreground">
        Mantenha esta tela aberta até terminar. Se você sair, o envio para; o
        que já foi gravado fica salvo e dá para desfazer em Importações
        anteriores.
      </p>
    </div>
  );
}
