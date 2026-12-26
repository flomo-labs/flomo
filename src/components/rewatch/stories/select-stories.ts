import type { Reaction } from "@/contracts/reaction";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import type { RewatchTone } from "../rewatch-tone";
import type { StoryId, StoryScene } from "./story";

// Quais stories existem para a pessoa e o dado de cada cena, na ordem do
// design. Bloco sem dado não vira story.

const MAX_YEARS = 17;
const MAX_POSTERS = 10;
const MAX_STARS = 10;

const TONES: Record<Exclude<StoryId, "emotion">, RewatchTone> = {
  opening: "pink",
  hours: "ink",
  months: "cream",
  marathon: "plum",
  genres: "amber",
  series: "navy",
  favorites: "ink",
  character: "cream",
  bookends: "navy",
  era: "peach",
  versus: "ink",
  profile: "pink",
};

const EMOTION_TONES: Record<Reaction, RewatchTone> = {
  chocado: "pink",
  confuso: "pink",
  amei: "pink",
  gostei: "pink",
  com_raiva: "plum",
  tenso: "plum",
  assustado: "plum",
  triste: "navy",
  emocionado: "navy",
  entediado: "navy",
  empolgado: "amber",
  entretido: "amber",
};

export const storyTone = (scene: StoryScene): RewatchTone =>
  scene.id === "emotion" ? EMOTION_TONES[scene.data.reaction] : TONES[scene.id];

// Do ano atual ao da década, no máximo 17: os que cabem no túnel. O último é
// sempre o da década.
export function tunnelYears(from: number, decade: number): number[] {
  const span = Math.max(1, from - decade);
  const count = Math.min(MAX_YEARS, span + 1);
  return Array.from({ length: count }, (_, i) =>
    Math.round(from - (span * i) / (count - 1)),
  );
}

// Séries do ano ou, para quem só viu filmes, os filmes.
export const rankedTitles = ({ topSeries, topMovies }: YearRecap) =>
  topSeries ?? topMovies ?? [];

// Pôsteres das cenas. Os primeiros são os da lista do ano, na mesma ordem, e os
// outros completam sem repetir.
export function storyPosters(recap: YearRecap): (string | null)[] {
  const ranked = rankedTitles(recap).map((title) => title.posterPath);
  const others = [
    ...(recap.favorites ?? []),
    ...(recap.months?.list.flatMap((m) => m.title ?? []) ?? []),
    ...(recap.topMovies ?? []),
  ].flatMap((title) => title.posterPath ?? []);
  const extra = [...new Set(others)].filter((path) => !ranked.includes(path));
  const posters = [...ranked, ...extra].slice(0, MAX_POSTERS);
  return posters.length > 0 ? posters : [null, null, null];
}

export const isTopRating = (halfStars: number) => halfStars >= MAX_STARS;

export function selectStories(
  recap: YearRecap,
  // Linha do personagem do ano nos créditos.
  winner: number,
): StoryScene[] {
  const { year, months, marathon, genres, reaction } = recap;
  const { bookends, era, versusPublic } = recap;
  const ranked = rankedTitles(recap);
  const stories: (StoryScene | null | false)[] = [
    { id: "opening", data: null },
    recap.watchTime && { id: "hours", data: null },
    months &&
      months.list[months.best - 1].minutes > 0 && {
        id: "months",
        data: {
          best: months.best - 1,
          share: months.list.map(
            (m) => m.minutes / months.list[months.best - 1].minutes,
          ),
        },
      },
    marathon && { id: "marathon", data: { views: marathon.views } },
    genres && {
      id: "genres",
      data: {
        share: genres.all
          .slice(0, 3)
          .map((g) => g.titles / genres.all[0].titles),
      },
    },
    ranked.length > 0 && { id: "series", data: { rows: ranked.length } },
    recap.favorites && { id: "favorites", data: null },
    reaction?.title
      ? {
          id: "emotion",
          data: {
            reaction: reaction.reaction,
            poster: reaction.title.posterPath,
          },
        }
      : null,
    recap.character && { id: "character", data: { winner } },
    bookends && {
      id: "bookends",
      data: { year, days: [bookends.first.day, bookends.last.day] },
    },
    era && { id: "era", data: { years: tunnelYears(year, era.decade) } },
    versusPublic && {
      id: "versus",
      data: { mine: versusPublic.mine, public: versusPublic.public },
    },
    recap.profile && { id: "profile", data: null },
  ];
  return stories.filter((story) => !!story);
}
