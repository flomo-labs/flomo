import { useId, type ReactNode } from "react";
import { cardVariants } from "@/components/ui/card";
import { ListGroup } from "@/components/ui/list-group";
import { cn } from "@/lib/utils";

// Grupo do painel de filtros: título pequeno e as linhas num cartão só, com
// divisor, rotulado para o leitor de tela.
export function FilterSection({
  title,
  role,
  columns = false,
  children,
}: {
  title: string;
  role: "radiogroup" | "group";
  // Duas colunas (gênero, que tem muitos itens).
  columns?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="flex flex-col gap-1">
      <h3 id={id} className="px-4 text-xs font-medium text-muted-foreground">
        {title}
      </h3>
      {columns ? (
        // Em duas colunas o divisor é por linha da grade, não por item.
        <div
          role={role}
          aria-labelledby={id}
          className={cn(
            cardVariants({ padding: "none" }),
            "grid grid-cols-2 overflow-hidden *:border-t *:border-border [&>*:nth-child(-n+2)]:border-t-0",
          )}
        >
          {children}
        </div>
      ) : (
        <ListGroup role={role} aria-labelledby={id}>
          {children}
        </ListGroup>
      )}
    </section>
  );
}
