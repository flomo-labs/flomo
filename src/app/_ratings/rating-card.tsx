import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

// Cartão "Sua nota" (#928): o nome à esquerda, as estrelas à direita e, quando
// há, o Tira-teima na linha de baixo. Telas do título e do episódio e folha dos
// Seguintes.
export function RatingCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Card
      variant="raised"
      padding="lg"
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3"
    >
      <p className="font-medium">{title}</p>
      {children}
    </Card>
  );
}
