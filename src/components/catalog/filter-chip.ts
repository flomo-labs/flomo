// Visual de um filtro do Descobrir (gatilho de Select, menu de gêneros e campo
// de ano exato): pílula `rounded-full` com borda; com valor escolhido fica em
// magenta suave (`bg-sidebar-primary/15`), como os chips do desenho aprovado.
export function filterChipClass(active: boolean): string {
  return active
    ? "h-9 rounded-full border-sidebar-primary/60 bg-sidebar-primary/15 px-3.5 font-medium text-sidebar-primary pointer-coarse:h-11"
    : "h-9 rounded-full border-border bg-transparent px-3.5 pointer-coarse:h-11";
}
