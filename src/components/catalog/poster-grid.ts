// Colunas da grade de pôsteres, iguais em toda tela (Descobrir, prateleiras,
// Biblioteca, perfil): 3 no celular, 5 a partir de 640px e 6 a partir de
// 1024px. Na página de 75rem os pôsteres ficam com cerca de 180px, como
// ficavam antes com 5 colunas na página de 60rem.
export const POSTER_GRID_CLASS =
  "grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6";

// Prateleira de uma linha só, com rolagem para o lado, para listas que não
// fecham as linhas da grade (o Top 10 tem 10 itens e a grade, 3, 5 ou 6
// colunas). Cada item ocupa a mesma largura de uma coluna da grade.
export const POSTER_ROW_CLASS =
  "flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]";
export const POSTER_ROW_ITEM_CLASS =
  "w-[calc((100%-1.5rem)/3)] shrink-0 snap-start sm:w-[calc((100%-3rem)/5)] lg:w-[calc((100%-3.75rem)/6)]";
