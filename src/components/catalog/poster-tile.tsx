import Link from "next/link";
import { Poster } from "@/components/catalog/poster";

// Só o pôster, como link, para os mosaicos (visão Pôsteres da Biblioteca):
// sem nome nem progresso; o nome do título fica no texto alternativo.
// Os links de lista de títulos não pré-carregam: cada pedido passa pelo proxy.
export function PosterTile({
  href,
  posterPath,
  posterAlt,
}: {
  href: string;
  posterPath: string | null;
  posterAlt: string;
}) {
  return (
    <Link href={href} prefetch={false} className="group block min-w-0">
      <Poster
        path={posterPath}
        size="w342"
        alt={posterAlt}
        className="transition-opacity group-hover:opacity-80"
      />
    </Link>
  );
}
