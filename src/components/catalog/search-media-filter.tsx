"use client";

import { useRouter } from "next/navigation";
import { FilterMenu } from "@/components/filter-menu";
import { type SearchMedia, searchHref } from "@/lib/search-url";

// Filtra os resultados da busca de títulos por tipo (Tudo, Séries, Filmes) no
// botão "Filtros" (`FilterMenu`, o padrão único de filtros, #899),
// mantendo o termo (`/buscar?q=`; Séries leva `midia=series` e Filmes
// `midia=filmes`, Tudo não leva nada). A escolha vive na URL, então voltar e
// compartilhar o link funcionam. Trocar de filtro volta à primeira página.
export function SearchMediaFilter({
  query,
  media,
  labels,
  disabled,
}: {
  query: string;
  media: SearchMedia;
  labels: { filter: string; all: string; series: string; movies: string };
  // Na aba Usuários o filtro de tipo não se aplica.
  disabled?: boolean;
}) {
  const router = useRouter();
  return (
    <FilterMenu
      label={labels.filter}
      iconOnly
      disabled={disabled}
      count={media !== "tudo" ? 1 : 0}
      groups={[
        {
          value: media,
          onChange: (next) => {
            router.push(searchHref({ query, media: next as SearchMedia }));
          },
          options: [
            { value: "tudo", label: labels.all },
            { value: "series", label: labels.series },
            { value: "filmes", label: labels.movies },
          ],
        },
      ]}
    />
  );
}
