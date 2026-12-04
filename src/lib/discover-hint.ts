import {
  DISCOVER_GENRES,
  DISCOVER_MAX_GENRES,
  DISCOVER_MIN_YEAR,
  DISCOVER_YEAR_BANDS,
  type DiscoverGenreId,
  type DiscoverYearBand,
} from "@/contracts/catalog";
import {
  currentYearLimit,
  discoverHref,
  type DiscoverMedia,
} from "@/lib/discover-url";

// Aviso "Ver no Descobrir" da busca (#419): texto como "terror 2020" ou
// "filmes de comédia" é, quase sempre, um pedido de filtro e não um título. A
// análise é pura e conservadora: só vale quando TODAS as palavras são
// reconhecidas (gênero, tipo, ano, década ou conectivo), para não confundir
// "Breaking Bad 2008" ou "drama coreano" com filtros. A busca por título segue
// normal; o aviso só oferece o atalho.

export type DiscoverHint = {
  genres: DiscoverGenreId[];
  media: DiscoverMedia;
  year?: number;
  yearBand?: DiscoverYearBand;
  href: string;
};

// Gêneros: o rótulo oficial (sem acento, minúsculo) vale; aqui entram só
// os apelidos que as pessoas digitam.
const GENRE_ALIASES: Record<string, DiscoverGenreId> = {
  western: "faroeste",
  "sci-fi": "ficcao-cientifica",
  scifi: "ficcao-cientifica",
  horror: "terror",
  doc: "documentario",
  musical: "musica",
};

const MEDIA_WORDS: Record<string, Exclude<DiscoverMedia, "tudo">> = {
  serie: "series",
  filme: "filmes",
  novela: "novelas",
  anime: "animes",
};

// Conectivos que não mudam o sentido ("filmes de terror dos anos 2010").
const FILLER = new Set([
  "de",
  "do",
  "da",
  "dos",
  "das",
  "e",
  "em",
  "com",
  "anos",
]);

export function normalizeHintWord(word: string): string {
  return word
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

// "comedias" e "dramas" valem como "comedia" e "drama".
function singular(word: string): string {
  return word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
}

const GENRE_BY_LABEL = new Map<string, DiscoverGenreId>(
  DISCOVER_GENRES.map((g) => [normalizeHintWord(g.label), g.id]),
);

function genreOf(phrase: string): DiscoverGenreId | undefined {
  return (
    GENRE_BY_LABEL.get(phrase) ??
    GENRE_BY_LABEL.get(singular(phrase)) ??
    GENRE_ALIASES[phrase]
  );
}

export function parseDiscoverHint(
  query: string,
  now = new Date(),
  // Tipo já escolhido na busca (`?midia=`): vale quando o texto não traz um.
  defaultMedia: DiscoverMedia = "tudo",
): DiscoverHint | null {
  const words = query
    .split(/\s+/)
    .map(normalizeHintWord)
    .filter((w) => w !== "");
  if (words.length === 0 || words.length > 8) return null;

  const genres: DiscoverGenreId[] = [];
  let media: DiscoverMedia = defaultMedia;
  let mediaSeen = false;
  let year: number | undefined;
  let yearBand: DiscoverYearBand | undefined;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (FILLER.has(word)) continue;

    // Gênero de duas palavras ("ficção científica").
    const next = words[i + 1];
    const pair = next ? genreOf(`${word} ${next}`) : undefined;
    if (pair) {
      genres.push(pair);
      i++;
      continue;
    }

    const genre = genreOf(word);
    if (genre) {
      genres.push(genre);
      continue;
    }

    const mediaWord = MEDIA_WORDS[singular(word)];
    if (mediaWord) {
      if (mediaSeen) return null;
      media = mediaWord;
      mediaSeen = true;
      continue;
    }

    // Década: "2010s" ou "anos 2010" (o "anos" já é conectivo).
    const band = /^(\d{4})s?$/.exec(word);
    if (band) {
      const value = Number(band[1]);
      const isBand =
        word.endsWith("s") || (words[i - 1] === "anos" && value % 10 === 0);
      const decade = `${value}s` as DiscoverYearBand;
      if (
        isBand &&
        (DISCOVER_YEAR_BANDS as readonly string[]).includes(decade)
      ) {
        if (year !== undefined || yearBand) return null;
        yearBand = decade;
        continue;
      }
      if (
        !isBand &&
        value >= DISCOVER_MIN_YEAR &&
        value <= currentYearLimit(now)
      ) {
        if (year !== undefined || yearBand) return null;
        year = value;
        continue;
      }
    }

    return null; // palavra desconhecida: provavelmente é um título
  }

  const uniqueGenres = [...new Set(genres)];
  if (uniqueGenres.length > DISCOVER_MAX_GENRES) return null;
  // Só gênero, ou ano/década junto com tipo: "2012" ou "filmes" sozinhos são
  // título (ou nada), não pedido de filtro.
  const hasYear = year !== undefined || yearBand !== undefined;
  if (uniqueGenres.length === 0 && !(hasYear && mediaSeen)) return null;

  return {
    genres: uniqueGenres,
    media,
    year,
    yearBand,
    href: discoverHref({ media, genres: uniqueGenres, year, yearBand }),
  };
}
