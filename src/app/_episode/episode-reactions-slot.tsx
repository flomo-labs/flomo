// Ponto de encaixe das reações e do voto no personagem favorito (#614/#615).
// Decisões do Renato: só aparecem DEPOIS de marcar o episódio como visto, são
// 10 reações e a pessoa pode escolher quantas quiser por episódio. Ainda não há
// back (migration e fonte do elenco): por enquanto não desenha nada. Quando a
// #615 chegar, este componente recebe o estado (`watched`) e o `episodeId`,
// renderiza a seção sob a nota e substitui o `null`.
export function EpisodeReactionsSlot({
  watched,
}: {
  episodeId: string;
  watched: boolean;
}) {
  if (!watched) return null;
  return null;
}
