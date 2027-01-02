import { Icon } from "@/components/icon";
import { cn } from "cn";

// Linha que abre no próprio lugar (Ajuda e avisos fixos), para dentro de um
// `ListGroup`. Usa o `details` do navegador: abre sem JavaScript, por teclado
// e leitor de tela, e a busca da página acha o texto. A seta aponta para baixo
// e vira quando a linha abre.
export function DisclosureItem({
  title,
  children,
  className,
  ...props
}: Omit<React.ComponentProps<"details">, "title"> & {
  title: React.ReactNode;
}) {
  return (
    <details className={cn("group px-4", className)} {...props}>
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 py-2.5 outline-none focus-visible:underline [&::-webkit-details-marker]:hidden">
        {title}
        <Icon
          name="chevronDown"
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="flex flex-col gap-4 pb-4 text-muted-foreground">
        {children}
      </div>
    </details>
  );
}
