"use client";

import { type ReactNode, useState } from "react";
import { FilterMenu } from "@/components/filter-menu";
import { PageHeader } from "@/components/page-header";

// Visão e recorte por tipo da Biblioteca, os dois no botão "Filtros" (o mesmo
// do Descobrir): menu com um grupo Visualização (Por situação, Pôsteres, Lista,
// Ocultos) e um grupo Tipo (Tudo/Séries/Filmes), com ✓ no item atual. As listas
// de todas as combinações chegam de uma vez, então trocar é instantâneo. A visão
// vive só nesta tela (ao reabrir, volta para a primeira); o tipo começa pelo da
// rota e a URL acompanha a troca, sem navegar. O botão fica na linha do título
// (`PageHeader`, à direita), sem linha própria.
export function LibraryFilters<V extends string, T extends string>({
  views,
  types,
  initialType,
  typePaths,
  lists,
  labels,
}: {
  views: readonly V[];
  types: readonly T[];
  initialType: T;
  typePaths: Record<T, string>;
  lists: Record<`${V}:${T}`, ReactNode>;
  labels: {
    title: string;
    filter: string;
    views: string;
    types: string;
    view: Record<V, string>;
    type: Record<T, string>;
  };
}) {
  const [view, setView] = useState<V>(views[0]);
  const [type, setType] = useState<T>(initialType);

  function selectType(next: T) {
    setType(next);
    window.history.replaceState(null, "", typePaths[next]);
  }

  // Os títulos de seção (Séries, Filmes) são links de verdade para a rota do
  // tipo. Como a troca pelo seletor só muda a URL sem navegar, o roteador acha
  // que ainda está na rota anterior e ignoraria o clique; então o clique
  // simples vira troca de tipo aqui, na fase de captura, antes de o `Link` do
  // Next tratar o clique (ele navegaria e deixaria a lista em Tudo). Com Ctrl/Cmd, botão do meio ou nova aba,
  // o link segue o caminho normal.
  function onListClick(event: React.MouseEvent<HTMLDivElement>) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const link = (event.target as Element).closest("a[href]");
    if (!link || !event.currentTarget.contains(link)) return;
    const href = link.getAttribute("href");
    const next = types.find((t) => typePaths[t] === href);
    if (next === undefined) return;
    event.preventDefault();
    selectType(next);
  }

  return (
    <>
      <PageHeader
        title={labels.title}
        action={
          <FilterMenu
            label={labels.filter}
            count={(view !== views[0] ? 1 : 0) + (type !== types[0] ? 1 : 0)}
            groups={[
              {
                label: labels.views,
                value: view,
                onChange: (next) => setView(next as V),
                options: views.map((v) => ({
                  value: v,
                  label: labels.view[v],
                })),
              },
              {
                label: labels.types,
                value: type,
                onChange: (next) => selectType(next as T),
                options: types.map((t) => ({
                  value: t,
                  label: labels.type[t],
                })),
              },
            ]}
          />
        }
      />
      <div onClickCapture={onListClick}>{lists[`${view}:${type}`]}</div>
    </>
  );
}
