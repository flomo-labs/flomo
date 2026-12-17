// Preferência de fixar os filtros do Descobrir como coluna lateral (#895).
// Fica num cookie do navegador (sem dado novo no banco): o servidor lê no
// pedido e já devolve a página no estado certo, sem salto.
export const DISCOVER_PIN_COOKIE = "flomo-descobrir-filtros-fixados";
