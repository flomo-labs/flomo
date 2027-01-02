import { useId } from "react";
import { cn } from "cn";

// Grupo com rótulo pequeno acima e, se houver, uma nota abaixo, como nas
// listas agrupadas do iOS. O conteúdo é um `ListGroup`.
export function ListSection({
  title,
  footnote,
  className,
  children,
}: {
  title: string;
  footnote?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn("flex flex-col gap-2", className)}
    >
      <h2 id={id} className="px-4 text-sm font-semibold text-muted-foreground">
        {title}
      </h2>
      {children}
      {footnote ? (
        <p className="px-4 text-xs text-muted-foreground">{footnote}</p>
      ) : null}
    </section>
  );
}
