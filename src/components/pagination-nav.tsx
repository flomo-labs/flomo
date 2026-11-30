import Link from "next/link";
import { Button } from "@/components/ui/button";

// Navegação entre páginas de resultados: "Anterior", "Página X de Y" e
// "Próxima" (cada botão só existe quando há para onde ir). `hrefOf` monta o
// endereço da página, para a tela manter os próprios filtros. Não aparece com
// uma página só.
export function PaginationNav({
  page,
  lastPage,
  hrefOf,
  labels,
}: {
  page: number;
  lastPage: number;
  hrefOf: (page: number) => string;
  labels: { aria: string; previous: string; next: string; status: string };
}) {
  if (lastPage <= 1) return null;
  return (
    <nav
      aria-label={labels.aria}
      className="flex items-center justify-between gap-3"
    >
      {page > 1 ? (
        <Button
          variant="outline"
          render={<Link href={hrefOf(page - 1)} />}
          nativeButton={false}
        >
          {labels.previous}
        </Button>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted-foreground">{labels.status}</span>
      {page < lastPage ? (
        <Button
          variant="outline"
          render={<Link href={hrefOf(page + 1)} />}
          nativeButton={false}
        >
          {labels.next}
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}
