import type { ReactNode } from "react";
import { px } from "./scale";

// Coluna do conteúdo de cada imagem. Precisa ser um elemento: o gerador põe
// lado a lado o que um componente devolve dentro de um fragmento.
export function ImageColumn({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: px(8) }}>
      {children}
    </div>
  );
}
