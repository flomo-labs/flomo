import { useId, type ReactNode } from "react";

// Grupo do painel de filtros: título pequeno e a lista de linhas, rotulada
// para o leitor de tela.
export function FilterSection({
  title,
  role,
  columns = false,
  children,
}: {
  title: string;
  role: "radiogroup" | "group";
  // Duas colunas de `md` para cima (gênero, que tem muitos itens).
  columns?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="flex flex-col gap-1">
      <h3 id={id} className="px-3 text-xs font-medium text-muted-foreground">
        {title}
      </h3>
      <div
        role={role}
        aria-labelledby={id}
        className={columns ? "grid md:grid-cols-2 md:gap-x-1" : "grid"}
      >
        {children}
      </div>
    </section>
  );
}
