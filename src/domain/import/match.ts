import type {
  ImportEpisodeItem,
  ImportItem,
  ImportMovieItem,
} from "@/contracts/import";
import type { CatalogProvider } from "../catalog/ports";
import { CATALOG_LOCALE } from "../catalog/types";
import type { CatalogRef, SearchItem } from "../catalog/types";
import type { ImportUnmatchedReason } from "./values";

// Casamento dos itens importados com o catálogo (#222). Só resolve e
// devolve o resultado: nada é gravado aqui (a prévia só mostra; gravar e
// resolver conflitos é da #223). Item que não casa nunca é descartado nem
// vira outro título em silêncio.

export const MAX_CANDIDATES = 5;
const SEARCH_LOCALE = CATALOG_LOCALE;

export type MovieVia = "tmdb" | "imdb" | "tvdb" | "name_year";

export type MatchResult =
  | { status: "matched"; kind: "series"; ref: CatalogRef }
  | {
      status: "matched";
      kind: "episode";
      show: CatalogRef;
      season: number;
      number: number;
    }
  | { status: "matched"; kind: "movie"; ref: CatalogRef; via: MovieVia }
  | {
      status: "unmatched";
      kind: "series" | "episode" | "movie";
      reason: Exclude<ImportUnmatchedReason, "invalid">;
      candidates: SearchItem[];
      // Só vem preenchido quando há certeza; nos filmes (#579) a fila nunca
      // pré-seleciona: a pessoa escolhe.
      preselected: CatalogRef | null;
    }
  // Especial (temporada 0) que o catálogo não tem: não vai para a fila.
  | { status: "skipped"; kind: "episode" };

type SeriesSuggestion = {
  reason: "no_match" | "ambiguous";
  candidates: SearchItem[];
};

export type MatchDeps = {
  provider: Pick<CatalogProvider, "findByExternalId" | "search">;
};

// Sem acento, caixa nem pontuação.
export function normalizeTitle(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const yearOf = (date: string | null) =>
  date && /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null;

const byPopularity = (a: SearchItem, b: SearchItem) =>
  (b.popularity ?? 0) - (a.popularity ?? 0);

function pickOne(refs: CatalogRef[]): CatalogRef | null {
  return refs.length === 1 ? refs[0] : null;
}

export async function matchImportItems(
  deps: MatchDeps,
  items: readonly ImportItem[],
): Promise<MatchResult[]> {
  const { provider } = deps;
  // Uma consulta por série e por filme, mesmo que apareça em vários itens.
  const seriesMemo = new Map<number, Promise<CatalogRef | null>>();
  const movieMemo = new Map<string, Promise<MatchResult>>();
  const nameMemo = new Map<number, Promise<SeriesSuggestion>>();

  // Uma consulta por id do TheTVDB, para série, episódio ou filme.
  const tvdbMemo = new Map<
    number,
    ReturnType<typeof provider.findByExternalId>
  >();
  const findTvdb = (tvdb: number) => {
    let p = tvdbMemo.get(tvdb);
    if (!p) {
      p = provider.findByExternalId("tvdb_id", String(tvdb));
      tvdbMemo.set(tvdb, p);
    }
    return p;
  };
  const findSeries = (tvdb: number) => {
    let p = seriesMemo.get(tvdb);
    if (!p) {
      p = findTvdb(tvdb).then((r) => pickOne(r.series));
      seriesMemo.set(tvdb, p);
    }
    return p;
  };

  // Série que o id do TheTVDB não achou (#582): busca pelo nome, só para
  // sugerir. O arquivo não traz o ano da série, então nada é escolhido sozinho.
  async function searchSeries(title: string): Promise<SeriesSuggestion> {
    // "Nome (2005)": o ano entre parênteses só ordena os candidatos.
    const [, name, year] =
      /^(.*?)(?:\s*\((\d{4})\))?$/.exec(title.trim()) ?? [];
    const query = name || title;
    const page = await provider.search(query, 1, SEARCH_LOCALE, "tv");
    const wanted = normalizeTitle(query);
    const sameName = page.items
      .filter(
        (c) =>
          normalizeTitle(c.title) === wanted ||
          normalizeTitle(c.originalTitle) === wanted,
      )
      .sort(byPopularity);
    const fromYear = (c: SearchItem) =>
      year !== undefined && yearOf(c.releaseDate) === Number(year) ? 0 : 1;
    sameName.sort((a, b) => fromYear(a) - fromYear(b));
    const rest = page.items
      .filter((c) => !sameName.includes(c))
      .sort(byPopularity);
    return {
      reason: sameName.length > 0 ? "ambiguous" : "no_match",
      candidates: [...sameName, ...rest].slice(0, MAX_CANDIDATES),
    };
  }

  // Uma busca por série do arquivo, mesmo com vários episódios.
  async function unmatchedSeries(
    kind: "series" | "episode",
    tvdb: number,
    title: string | null,
  ): Promise<MatchResult> {
    let p = nameMemo.get(tvdb);
    if (!p) {
      p = title
        ? searchSeries(title)
        : Promise.resolve({ reason: "no_match", candidates: [] });
      // Sem nome, outro item da mesma série ainda pode trazer um.
      if (title) nameMemo.set(tvdb, p);
    }
    return { status: "unmatched", kind, ...(await p), preselected: null };
  }

  async function matchEpisode(item: ImportEpisodeItem): Promise<MatchResult> {
    // Pelo id do episódio: acerta mesmo quando a ordem de temporadas difere.
    if (item.episodeTvdb) {
      const found = await findTvdb(item.episodeTvdb);
      if (found.episodes.length === 1) {
        const [e] = found.episodes;
        return { status: "matched", kind: "episode", ...e };
      }
    }
    // Plano B: série pelo id dela, temporada e número do arquivo.
    const show = await findSeries(item.seriesTvdb);
    if (show) {
      return {
        status: "matched",
        kind: "episode",
        show,
        season: item.season,
        number: item.number,
      };
    }
    if (item.season === 0) return { status: "skipped", kind: "episode" };
    return unmatchedSeries("episode", item.seriesTvdb, item.seriesTitle);
  }

  async function matchMovieByName(item: ImportMovieItem): Promise<MatchResult> {
    const page = await provider.search(item.title, 1, SEARCH_LOCALE, "movie");
    const wanted = normalizeTitle(item.title);
    const sameName = page.items
      .filter(
        (c) =>
          normalizeTitle(c.title) === wanted ||
          normalizeTitle(c.originalTitle) === wanted,
      )
      .sort(byPopularity);

    // Ano do arquivo (se houver) é regra: título igual com outro ano não casa.
    let pool = sameName;
    if (item.year) {
      pool = sameName.filter((c) => yearOf(c.releaseDate) === item.year);
      if (pool.length === 1) {
        return {
          status: "matched",
          kind: "movie",
          ref: pool[0].ref,
          via: "name_year",
        };
      }
    }
    // Sem ano no arquivo, só o nome não basta (#579): vai para a revisão.

    // Vários títulos iguais: o ano de lançamento real do arquivo desempata.
    if (pool.length >= 1 && item.releaseYear) {
      const byYear = pool.filter(
        (c) => yearOf(c.releaseDate) === item.releaseYear,
      );
      if (byYear.length === 1) {
        return {
          status: "matched",
          kind: "movie",
          ref: byYear[0].ref,
          via: "name_year",
        };
      }
    }

    if (pool.length >= 1) {
      const candidates = pool.slice(0, MAX_CANDIDATES);
      return {
        status: "unmatched",
        kind: "movie",
        reason: "ambiguous",
        candidates,
        preselected: null,
      };
    }
    // Sem certeza (nada com o mesmo nome, ou nome igual com outro ano): os de
    // mesmo nome vêm primeiro, depois os mais populares; nada é pré-selecionado.
    const rest = [...page.items]
      .filter((c) => !sameName.includes(c))
      .sort(byPopularity);
    return {
      status: "unmatched",
      kind: "movie",
      reason: "no_match",
      candidates: [...sameName, ...rest].slice(0, MAX_CANDIDATES),
      preselected: null,
    };
  }

  async function matchMovie(item: ImportMovieItem): Promise<MatchResult> {
    // O id já é o do catálogo (TMDB): a gravação confere o título no provedor.
    if (item.tmdb) {
      const ref: CatalogRef = {
        mediaType: "movie",
        externalId: String(item.tmdb),
      };
      return { status: "matched", kind: "movie", ref, via: "tmdb" };
    }
    if (item.imdb) {
      const r = await provider.findByExternalId("imdb_id", item.imdb);
      const ref = pickOne(r.movies);
      if (ref) return { status: "matched", kind: "movie", ref, via: "imdb" };
    }
    if (item.tvdb) {
      const r = await findTvdb(item.tvdb);
      const ref = pickOne(r.movies);
      if (ref) return { status: "matched", kind: "movie", ref, via: "tvdb" };
    }
    return matchMovieByName(item);
  }

  return Promise.all(
    items.map(async (item): Promise<MatchResult> => {
      if (item.kind === "series") {
        const ref = await findSeries(item.tvdb);
        if (ref) return { status: "matched", kind: "series", ref };
        // Sem estado, a série sozinha não vai para a fila: não precisa buscar.
        return unmatchedSeries(
          "series",
          item.tvdb,
          item.state ? item.title : null,
        );
      }
      if (item.kind === "episode") return matchEpisode(item);
      const key = `${item.tmdb ?? ""}|${item.imdb ?? ""}|${item.tvdb ?? ""}|${normalizeTitle(item.title)}|${item.year ?? ""}|${item.releaseYear ?? ""}`;
      let p = movieMemo.get(key);
      if (!p) {
        p = matchMovie(item);
        movieMemo.set(key, p);
      }
      return p;
    }),
  );
}
