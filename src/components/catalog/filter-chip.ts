// Visual de um filtro do Descobrir (gatilho de Select, menu de gêneros e campo
// de ano exato): pílula `rounded-full` com borda; com valor escolhido fica em
// magenta suave (`bg-accent-text/12`), como os chips do desenho aprovado.
export function filterChipClass(active: boolean): string {
  return active
    ? "h-9 rounded-full border-accent-text/60 bg-accent-text/12 px-3.5 font-medium text-accent-text pointer-coarse:h-11"
    : "h-9 rounded-full border-border bg-transparent px-3.5 pointer-coarse:h-11";
}
