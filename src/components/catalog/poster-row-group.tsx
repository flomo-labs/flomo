import type { ReactNode } from "react";
import { ListGroup } from "@/components/ui/list-group";

// Linhas de título em um cartão só (#1216): a fila de Seguintes e os
// lançamentos. Os filhos são `li` com um `PosterRow plain` de pôster `sm`; o
// divisor começa no texto (12px + pôster de 48px + 12px) e acaba onde acaba a
// ação. `isolate` prende o `z-10` dos controles dentro da própria linha.
export function PosterRowGroup({ children }: { children: ReactNode }) {
  return (
    <ListGroup
      render={<ul />}
      className="[--list-inset:--spacing(18)] *:isolate *:min-w-0 [&>*+*]:before:right-3"
    >
      {children}
    </ListGroup>
  );
}
