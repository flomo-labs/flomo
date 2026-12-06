import type { ImportMovieItem } from "@/contracts/import";
import { parseCsv } from "./csv";
import { cleanText, dedupe } from "./normalize";
import { normalizeTitle } from "./match";

// Letterboxd (formato 4, só filmes): `watched.csv`, `diary.csv`,
// `ratings.csv` e `watchlist.csv`. Não tem id de catálogo, mas o ano sempre
// vem, o que torna o casamento por nome e ano confiável. `profile.csv`,
// comentários, resenhas e curtidos nunca são lidos.

export type ParseLetterboxdInput = {
  watchedCsv?: string;
  diaryCsv?: string;
  ratingsCsv?: string;
  watchlistCsv?: string;
  now: Date;
};

type Row = Record<string, string>;

const keyOf = (name: string, year: number | null) =>
  `${normalizeTitle(name)}:${year ?? ""}`;

function yearOf(v: string | undefined): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1870 && n <= 2200 ? n : null;
}

// Nota de 0,5 a 5 em passos de 0,5 = 1 a 10 meias estrelas.
export function letterboxdRating(v: string | undefined): number | null {
  const n = Number(v);
  if (!v || !Number.isFinite(n)) return null;
  const half = Math.round(n * 2);
  return half >= 1 && half <= 10 ? half : null;
}

// `Watched Date` do diário é só o dia; vira meia-noite UTC com precisão "dia".
function dayToIso(v: string | undefined, now: Date): string | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  if (d.getUTCFullYear() < 1900 || d.getTime() > now.getTime()) return null;
  return d.toISOString();
}

export function parseLetterboxd(input: ParseLetterboxdInput): {
  items: ImportMovieItem[];
  stats: { moviesSkipped: number };
} {
  let moviesSkipped = 0;
  const base = (row: Row, count = false) => {
    const title = cleanText(row.Name);
    if (!title) {
      if (count) moviesSkipped++;
      return null;
    }
    return { title, year: yearOf(row.Year) };
  };

  const ratings = new Map<string, number>();
  for (const row of input.ratingsCsv ? parseCsv(input.ratingsCsv) : []) {
    const b = base(row);
    const r = letterboxdRating(row.Rating);
    if (b && r) ratings.set(keyOf(b.title, b.year), r);
  }

  // A nota é do filme, não da visualização: quem não está em `ratings.csv`
  // usa a nota de qualquer entrada do diário.
  for (const row of input.diaryCsv ? parseCsv(input.diaryCsv) : []) {
    const b = base(row);
    const r = letterboxdRating(row.Rating);
    const k = b ? keyOf(b.title, b.year) : null;
    if (k && r && !ratings.has(k)) ratings.set(k, r);
  }

  const movies: ImportMovieItem[] = [];
  const push = (
    row: Row,
    watched: boolean,
    watchedAt: string | null,
    rating: string | undefined,
  ) => {
    const b = base(row, true);
    if (!b) return;
    movies.push({
      kind: "movie",
      imdb: null,
      tvdb: null,
      title: b.title,
      year: b.year,
      releaseYear: null,
      watched,
      watchlist: !watched,
      watchedAt,
      precision: watchedAt ? "day" : "unknown",
      halfStars: watched
        ? (letterboxdRating(rating) ??
          ratings.get(keyOf(b.title, b.year)) ??
          null)
        : null,
    });
  };

  // Diário: data real de visualização. Reassistido repete o filme: fica a mais
  // antiga (um registro só).
  for (const row of input.diaryCsv ? parseCsv(input.diaryCsv) : []) {
    push(row, true, dayToIso(row["Watched Date"], input.now), row.Rating);
  }
  // Vistos sem entrada no diário entram sem data (a `Date` é a da marcação).
  for (const row of input.watchedCsv ? parseCsv(input.watchedCsv) : []) {
    push(row, true, null, undefined);
  }
  for (const row of input.watchlistCsv ? parseCsv(input.watchlistCsv) : []) {
    push(row, false, null, undefined);
  }

  // Um registro por filme; o visto vence a vontade de ver, e com data vence
  // sem data.
  const merged = dedupe(
    movies.filter((m, _i, all) => {
      if (m.watched) return true;
      return !all.some(
        (o) => o.watched && keyOf(o.title, o.year) === keyOf(m.title, m.year),
      );
    }),
    (m) => `${keyOf(m.title, m.year)}:${m.watched}`,
  );
  return { items: merged, stats: { moviesSkipped } };
}
