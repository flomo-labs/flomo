import type { ImportMovieItem, ImportWatch } from "@/contracts/import";
import { parseCsv } from "./csv";
import { cleanText, dedupe } from "./normalize";
import { normalizeTitle } from "./match";
import { UNDATED_WATCH, withWatches } from "./watches";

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

// `Watched Date` do diário é só o dia; vira meio-dia UTC com precisão "dia"
// (como o resto do app, para o fuso de Brasília não mudar o dia).
function dayToIso(v: string | undefined, now: Date): string | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  if (d.getUTCFullYear() < 1900 || d.getTime() > now.getTime() + 86_400_000)
    return null;
  return (d.getTime() > now.getTime() ? now : d).toISOString();
}

// Filmes cuja sessão mais antiga do diário vem marcada como `Rewatch`.
function rewatchedFirst(diaryCsv: string | undefined): string[] {
  const first = new Map<string, { date: string; rewatch: boolean }>();
  for (const row of diaryCsv ? parseCsv(diaryCsv) : []) {
    const title = cleanText(row.Name);
    if (!title) continue;
    const k = keyOf(title, yearOf(row.Year));
    const date = row["Watched Date"] ?? "";
    const rewatch = (row.Rewatch ?? "").trim().toLowerCase() === "yes";
    const cur = first.get(k);
    if (!cur || date < cur.date || (date === cur.date && !rewatch)) {
      first.set(k, { date, rewatch });
    }
  }
  return [...first].filter(([, v]) => v.rewatch).map(([k]) => k);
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

  // A nota é do filme, não da visualização: vale a de `ratings.csv` (a atual);
  // sem ela, a da entrada mais recente do diário.
  const diaryRatings = new Map<string, { date: string; rating: number }>();
  for (const row of input.diaryCsv ? parseCsv(input.diaryCsv) : []) {
    const b = base(row);
    const r = letterboxdRating(row.Rating);
    if (!b || !r) continue;
    const k = keyOf(b.title, b.year);
    const date = row["Watched Date"] ?? "";
    const cur = diaryRatings.get(k);
    if (!cur || date > cur.date) diaryRatings.set(k, { date, rating: r });
  }

  const movies: ImportMovieItem[] = [];
  const push = (
    row: Row,
    watched: boolean,
    watchedAt: string | null,
    countSkip = true,
  ) => {
    const b = base(row, countSkip);
    if (!b) return;
    const k = keyOf(b.title, b.year);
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
        ? (ratings.get(k) ?? diaryRatings.get(k)?.rating ?? null)
        : null,
    });
  };

  // Diário: data real de visualização, uma linha por sessão.
  for (const row of input.diaryCsv ? parseCsv(input.diaryCsv) : []) {
    // Sem nome o filme também aparece em `watched.csv`: conta uma vez só.
    push(
      row,
      true,
      dayToIso(row["Watched Date"], input.now),
      !input.watchedCsv,
    );
  }
  const sessions = new Map<string, ImportWatch[]>();
  for (const m of movies) {
    const k = keyOf(m.title, m.year);
    sessions.set(k, [
      ...(sessions.get(k) ?? []),
      { watchedAt: m.watchedAt, precision: m.precision },
    ]);
  }
  // Sessão mais antiga do diário marcada como `Rewatch`: houve uma anterior,
  // sem data.
  for (const k of rewatchedFirst(input.diaryCsv)) {
    sessions.get(k)?.push(UNDATED_WATCH);
  }
  // Vistos sem entrada no diário entram sem data (a `Date` é a da marcação).
  for (const row of input.watchedCsv ? parseCsv(input.watchedCsv) : []) {
    push(row, true, null);
  }
  for (const row of input.watchlistCsv ? parseCsv(input.watchlistCsv) : []) {
    push(row, false, null);
  }

  // Um item por filme; o visto vence a vontade de ver, e com data vence
  // sem data.
  const watchedKeys = new Set(
    movies.filter((m) => m.watched).map((m) => keyOf(m.title, m.year)),
  );
  const merged = dedupe(
    movies.filter((m) => m.watched || !watchedKeys.has(keyOf(m.title, m.year))),
    (m) => `${keyOf(m.title, m.year)}:${m.watched}`,
  );
  const items = merged.map((m) => {
    const watches = m.watched ? sessions.get(keyOf(m.title, m.year)) : null;
    return watches ? withWatches(m, watches) : m;
  });
  return { items, stats: { moviesSkipped } };
}
