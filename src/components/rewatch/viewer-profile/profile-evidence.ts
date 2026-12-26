import type { ViewerProfileId } from "@/domain/recap/profile";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import type { RewatchText } from "../format";

type Figure = { value: string; label: string };

// "Por que é o seu": o número que definiu o perfil e, quando existe, um segundo
// que o completa. Todos saem dos blocos do Rewatch.
export function profileEvidence(
  recap: YearRecap,
  { t, nf, time }: RewatchText,
  reactionName: (
    reaction: NonNullable<YearRecap["reaction"]>["reaction"],
  ) => string,
): Figure[] {
  if (!recap.profile) return [];
  const { id, value } = recap.profile;
  const percent = `${Math.round(value * 100)}%`;
  const count = nf.format(value);
  const figure = (value: string | number, label: string): Figure => ({
    value: typeof value === "number" ? nf.format(value) : value,
    label,
  });
  const second = <T>(
    data: T | null | undefined | false,
    make: (data: T) => Figure,
  ): Figure[] => (data ? [make(data)] : []);
  const {
    marathon,
    streak,
    languages,
    favorites,
    topSeries,
    watchTime,
    era,
    rewatched,
    reaction,
    social,
  } = recap;
  const others = (languages ?? []).slice(1).reduce((n, l) => n + l.titles, 0);

  const figures: Record<ViewerProfileId, () => Figure[]> = {
    maratona: () => [
      figure(count, t("profile.evidence.maratona", { count: value })),
      ...second(marathon, (m) =>
        figure(m.views, t("profile.evidence.maratonaBest")),
      ),
    ],
    diario: () => [
      figure(percent, t("profile.evidence.diario")),
      ...second(streak, (s) =>
        figure(s.days, t("profile.evidence.diarioStreak")),
      ),
    ],
    descoberta: () => [
      figure(count, t("profile.evidence.descoberta")),
      ...second(others, (n) =>
        figure(n, t("profile.evidence.descobertaOther", { count: n })),
      ),
    ],
    critica: () => [
      figure(percent, t("profile.evidence.critica")),
      ...second(favorites, ([top]) =>
        figure(
          nf.format(Math.round(top.halfStars) / 2),
          t("profile.evidence.criticaBest"),
        ),
      ),
    ],
    fidelidade: () => [
      figure(percent, t("profile.evidence.fidelidade")),
      ...second(topSeries, ([top]) =>
        figure(
          time(top.minutes),
          t("profile.evidence.fidelidadeTitle", { title: top.name }),
        ),
      ),
    ],
    cinema: () => [
      figure(percent, t("profile.evidence.cinema")),
      ...second(watchTime?.movies, (n) =>
        figure(n, t("profile.evidence.cinemaMovies", { count: n })),
      ),
    ],
    "maquina-do-tempo": () => [
      figure(percent, t("profile.evidence.maquina-do-tempo")),
      ...second(era, (e) =>
        figure(String(e.oldest.year), t("profile.evidence.maquinaOldest")),
      ),
    ],
    bis: () => [
      figure(percent, t("profile.evidence.bis")),
      ...second(rewatched, (r) =>
        figure(r.times, t("profile.evidence.bisTimes")),
      ),
    ],
    emocao: () => [
      figure(Math.round(value * 10), t("profile.evidence.emocao")),
      ...second(reaction, (r) =>
        figure(
          r.total,
          t("profile.evidence.emocaoTop", {
            reaction: reactionName(r.reaction).toLowerCase(),
          }),
        ),
      ),
    ],
    conversa: () => [
      figure(count, t("profile.evidence.conversa", { count: value })),
      ...second(social?.likesReceived, (n) =>
        figure(n, t("profile.evidence.conversaLikes", { count: n })),
      ),
    ],
  };
  return figures[id]();
}
