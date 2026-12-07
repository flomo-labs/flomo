import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";

// Lista vazia: cartão preenchido (`Card`, sem borda; #557/#613) centralizado com ilustração opcional, título em
// negrito, descrição e, se houver, o botão que leva ao próximo passo (desenho
// aprovado do PR 3).
export function EmptyState({
  title,
  description,
  icon,
  action,
  secondaryAction,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  secondaryAction?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      {icon ? <div className="text-muted-foreground/50">{icon}</div> : null}
      <div className="flex flex-col gap-1">
        <p className="font-semibold">{title}</p>
        {description ? (
          <p className="text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action || secondaryAction ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </Card>
  );
}
