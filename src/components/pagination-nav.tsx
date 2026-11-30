import Link from "next/link";
import { Button } from "@/components/ui/button";
import { pageItems } from "@/lib/pagination";

// Navegação entre páginas de resultados: "Anterior", os números das páginas
// (primeira, última e a atual com uma vizinha de cada lado, o resto em
// reticências) e "Próxima". Cada número é um link, então dá para ir direto a
// uma página. `hrefOf` monta o endereço da página, para a tela manter os
// próprios filtros. Não aparece com uma página só. Quebra de linha no celular.
export function PaginationNav({
  page,
  lastPage,
  hrefOf,
  labels,
}: {
  page: number;
  lastPage: number;
  hrefOf: (page: number) => string;
  labels: {
    aria: string;
    previous: string;
    next: string;
    // "Ir para a página N", lido pelo leitor de tela em cada número.
    goTo: (page: number) => string;
  };
}) {
  const items = pageItems(page, lastPage);
  if (items.length === 0) return null;
  return (
    <nav
      aria-label={labels.aria}
      className="flex flex-wrap items-center justify-center gap-1.5"
    >
      {page > 1 ? (
        <Button
          variant="outline"
          render={<Link href={hrefOf(page - 1)} />}
          nativeButton={false}
        >
          {labels.previous}
        </Button>
      ) : null}
      <ul className="flex items-center gap-1.5">
        {items.map((item, index) => (
          <li key={item === "gap" ? `gap-${index}` : item}>
            {item === "gap" ? (
              <span aria-hidden className="px-1 text-muted-foreground">
                …
              </span>
            ) : item === page ? (
              <Button
                size="icon"
                aria-current="page"
                aria-label={labels.goTo(item)}
                render={<span />}
                nativeButton={false}
              >
                {item}
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                aria-label={labels.goTo(item)}
                render={<Link href={hrefOf(item)} />}
                nativeButton={false}
              >
                {item}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {page < lastPage ? (
        <Button
          variant="outline"
          render={<Link href={hrefOf(page + 1)} />}
          nativeButton={false}
        >
          {labels.next}
        </Button>
      ) : null}
    </nav>
  );
}
