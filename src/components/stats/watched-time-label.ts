import {
  watchedTimeFull,
  type WatchedTimePart,
} from "@/domain/profile/profile-page";

// Mesma notação do cartão do perfil (maior unidade, subindo para mês e ano
// quando cabe), mas completa: com espaço, mostra todas as unidades até os
// minutos ("6 meses 23 dias 4 h 12 min"). `unit` formata uma parte
// ("dias", "h", "min") com o plural certo.
export function watchedTimeLabel(
  minutes: number,
  nf: Intl.NumberFormat,
  unit: (p: WatchedTimePart) => string,
): { value: string; unit: string } {
  const [head, ...tail] = watchedTimeFull(minutes);
  return {
    value: nf.format(head.value),
    unit: [
      unit(head),
      ...tail.flatMap((p) => [nf.format(p.value), unit(p)]),
    ].join(" "),
  };
}

// No cartão do resumo o número grande leva a maior unidade ("2 dias") e o
// resto fica ao lado, menor ("21 h 16 min").
export function watchedTimeHeadline(
  minutes: number,
  nf: Intl.NumberFormat,
  unit: (p: WatchedTimePart) => string,
): { head: string; tail: string } {
  const [head, ...tail] = watchedTimeFull(minutes);
  return {
    head: `${nf.format(head.value)} ${unit(head)}`,
    tail: tail.flatMap((p) => [nf.format(p.value), unit(p)]).join(" "),
  };
}
