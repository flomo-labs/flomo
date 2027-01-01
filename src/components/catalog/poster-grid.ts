// Colunas da grade de pôsteres, iguais em toda tela (Descobrir, prateleiras,
// Biblioteca, perfil): 3 no celular, 4 a partir de 640px e 6 a partir de
// 1024px. As prateleiras trazem 12 ou 24 itens (`SHELF_SIZE`,
// `BROWSE_SHELF_SIZE`), múltiplos de 3, 4 e 6, para a grade não terminar em
// linha incompleta. Na página de 75rem os pôsteres ficam
// com cerca de 180px, como antes com 5 colunas na página de 60rem.
export const POSTER_GRID_CLASS =
  "grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6";
