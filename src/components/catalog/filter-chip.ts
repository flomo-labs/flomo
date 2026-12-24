// Visual de um chip de filtro do Descobrir (Tipo, Ordenar, gatilho "Filtros" e
// filtros ativos): pílula `rounded-full` com fundo `field-fill`, sem borda
// (40px, 44px no toque); com valor escolhido fica em magenta suave
// (`bg-accent-text/12`), como os chips do desenho aprovado.
export function filterChipClass(active: boolean): string {
  return active
    ? "h-control-lg rounded-full border-transparent bg-accent-text/12 px-4 font-medium text-accent-text pointer-coarse:h-touch"
    : "h-control-lg rounded-full border-transparent bg-field-fill px-4 pointer-coarse:h-touch";
}
