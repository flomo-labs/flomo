// Altura do título de Seguintes igual nas duas visões (#1216): a ação muda
// ("Filtros" ou Lista / Calendário, a mais alta) e nada abaixo pode se mexer.
// Sem quebra de linha, para a ação não descer em tela estreita. A ação não
// encolhe (sairia da tela): quem cede espaço é o título.
export const FOLLOWING_HEADER =
  "flex-nowrap min-h-control-lg pointer-coarse:min-h-[calc(var(--spacing-touch)+6px)] [&>div:first-of-type]:basis-0 [&>div:last-of-type:not(:first-of-type)]:shrink-0";
