// Perfil de espectador do Resumo do ano. Cada perfil mede um hábito e tem um
// mínimo. Entre os que o alcançam, vale o que mais o ultrapassa em proporção,
// e a ordem da lista desempata. Os textos de cada perfil ficam na tela, que
// mostra todos, não só o da pessoa.
export const VIEWER_PROFILES = [
  // Dias com muitos episódios ou filmes marcados.
  { id: "maratona", min: 6 },
  // Parte dos dias do ano em que assistiu.
  { id: "diario", min: 0.35 },
  // Idiomas originais diferentes.
  { id: "descoberta", min: 5 },
  // Parte dos títulos com nota.
  { id: "critica", min: 0.6 },
  // Parte do tempo na série mais assistida.
  { id: "fidelidade", min: 0.35 },
  // Parte do tempo em filmes.
  { id: "cinema", min: 0.5 },
  // Parte dos títulos lançados antes de 2000.
  { id: "maquina-do-tempo", min: 0.3 },
  // Parte das visualizações que são repetição.
  { id: "bis", min: 0.15 },
  // Reações por visualização.
  { id: "emocao", min: 0.6 },
  // Comentários publicados.
  { id: "conversa", min: 30 },
] as const;

export type ViewerProfileId = (typeof VIEWER_PROFILES)[number]["id"];

// Registros no ano para o perfil dizer algo, e o que conta como dia de
// maratona.
export const MIN_PROFILE_VIEWS = 10;
export const MARATHON_DAY_VIEWS = 5;

export function pickProfile(values: Record<ViewerProfileId, number>) {
  let best: { id: ViewerProfileId; value: number; score: number } | null = null;
  for (const { id, min } of VIEWER_PROFILES) {
    const value = values[id];
    const score = value / min;
    if (score >= 1 && (!best || score > best.score))
      best = { id, value, score };
  }
  return best && { id: best.id, value: best.value };
}
