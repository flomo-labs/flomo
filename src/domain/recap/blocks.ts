import type { Reaction } from "@/contracts/reaction";
import type { RecapData, RecapEvent, RecapTitle } from "./ports";
import { MARATHON_DAY_VIEWS, MIN_PROFILE_VIEWS, pickProfile } from "./profile";

// Blocos do Resumo do ano. Cada um é uma função pura que devolve `null` quando
// não há dado suficiente, e a tela não mostra o bloco. Estatística nova entra
// como uma função a mais em `RECAP_BLOCKS`.

export const TOP_ITEMS = 5;
// Mínimos para o bloco dizer algo.
export const MIN_MARATHON_VIEWS = 3;
export const MIN_STREAK_DAYS = 3;
export const MIN_WEEKDAY_DAYS = 5;
export const MIN_CHARACTER_VOTES = 2;
export const MIN_FAVORITE_HALF_STARS = 8;
export const MIN_PUBLIC_VOTES = 50;
export const MIN_PUBLIC_GAP = 2.5;

type Context = RecapData & {
  byId: Map<string, RecapTitle>;
  // Registros marcados um a um na hora: base de maratona, sequência e dia da
  // semana, que o importado, o retroativo e a marcação em lote distorceriam.
  daily: RecapEvent[];
};

export function recapContext(data: RecapData): Context {
  const byId = new Map(data.titles.map((t) => [t.titleId, t]));
  const events = data.events.filter((e) => byId.has(e.titleId));
  // Marcar a temporada de uma vez grava o mesmo instante em vários itens.
  const atSameTime = new Map<string, number>();
  for (const e of events) {
    atSameTime.set(e.watchedAt, (atSameTime.get(e.watchedAt) ?? 0) + 1);
  }
  return {
    ...data,
    events,
    byId,
    daily: events.filter((e) => e.live && atSameTime.get(e.watchedAt) === 1),
  };
}

function group<T>(items: readonly T[], key: (item: T) => string) {
  const out = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = out.get(k);
    if (list) list.push(item);
    else out.set(k, [item]);
  }
  return [...out.entries()];
}

const sum = <T>(items: readonly T[], value: (item: T) => number) =>
  items.reduce((total, item) => total + value(item), 0);

const minutesOf = (events: readonly RecapEvent[]) =>
  sum(events, (e) => e.minutes);

const lastAt = (events: readonly RecapEvent[]) =>
  events.reduce(
    (max, e) => (e.watchedAt > max ? e.watchedAt : max),
    events[0].watchedAt,
  );

const average = (values: readonly number[]) =>
  sum(values, (v) => v) / values.length;

// Uma nota por item: rever não repete a nota na média.
const ratingsOf = (events: readonly RecapEvent[]) => [
  ...new Map(
    events.flatMap((e) =>
      e.rating === null ? [] : [[e.episodeId ?? e.titleId, e.rating] as const],
    ),
  ).values(),
];

const or = <T>(list: T[]) => (list.length > 0 ? list : null);

function titleRef(t: RecapTitle) {
  return {
    titleId: t.titleId,
    isMovie: t.isMovie,
    name: t.name,
    posterPath: t.posterPath,
  };
}

// Um por título visto, com os registros dele.
function seen(c: Context) {
  return group(c.events, (e) => e.titleId).map(([id, events]) => ({
    title: c.byId.get(id)!,
    events,
  }));
}

function watchTime(c: Context) {
  if (c.events.length === 0) return null;
  const episodes = new Set(c.events.flatMap((e) => e.episodeId ?? []));
  const movies = new Set(
    c.events.filter((e) => e.episodeId === null).map((e) => e.titleId),
  );
  return {
    minutes: minutesOf(c.events),
    episodes: episodes.size,
    movies: movies.size,
  };
}

// O título com mais tempo num grupo de registros. No empate, o mais visto.
function champion(c: Context, events: readonly RecapEvent[]) {
  const [top] = group(events, (e) => e.titleId).sort(
    ([a, x], [b, y]) =>
      minutesOf(y) - minutesOf(x) || y.length - x.length || a.localeCompare(b),
  );
  return top ? titleRef(c.byId.get(top[0])!) : null;
}

// Doze meses, com o campeão de cada um. Cada visualização conta.
function months(c: Context) {
  if (c.events.length === 0) return null;
  const list = Array.from({ length: 12 }, (_, i) => {
    const events = c.events.filter((e) => Number(e.day.slice(5, 7)) === i + 1);
    return {
      month: i + 1,
      views: events.length,
      minutes: minutesOf(events),
      title: champion(c, events),
    };
  });
  const best = list.reduce((a, b) =>
    (b.minutes - a.minutes || b.views - a.views) > 0 ? b : a,
  );
  return { list, best: best.month };
}

function genres(c: Context) {
  const top = (rows: readonly { title: RecapTitle }[]) =>
    group(
      rows.flatMap((s) => s.title.genres),
      (g) => g.id,
    )
      .map(([id, list]) => ({ id, name: list[0].name, titles: list.length }))
      .sort(
        (a, b) => b.titles - a.titles || a.name.localeCompare(b.name, "pt-BR"),
      )
      .slice(0, TOP_ITEMS);
  const all = seen(c);
  const out = {
    all: top(all),
    series: top(all.filter((s) => !s.title.isMovie)),
    movies: top(all.filter((s) => s.title.isMovie)),
  };
  return out.all.length > 0 ? out : null;
}

function ranking(c: Context, isMovie: boolean) {
  return seen(c)
    .filter((s) => s.title.isMovie === isMovie)
    .map((s) => ({
      ...titleRef(s.title),
      views: s.events.length,
      minutes: minutesOf(s.events),
      best: Math.max(0, ...ratingsOf(s.events)),
      last: lastAt(s.events),
    }))
    .sort(
      (a, b) =>
        (isMovie
          ? b.views - a.views || b.best - a.best
          : b.minutes - a.minutes || b.views - a.views) ||
        b.last.localeCompare(a.last) ||
        a.titleId.localeCompare(b.titleId),
    )
    .slice(0, TOP_ITEMS)
    .map(({ titleId, name, posterPath, views, minutes }) => ({
      titleId,
      name,
      posterPath,
      views,
      minutes,
    }));
}

// Maiores notas do ano (média das notas dadas ao título).
function favorites(c: Context) {
  return or(
    seen(c)
      .flatMap((s) => {
        const ratings = ratingsOf(s.events);
        if (ratings.length === 0) return [];
        const halfStars = average(ratings);
        return halfStars >= MIN_FAVORITE_HALF_STARS
          ? [{ ...titleRef(s.title), halfStars, ratings: ratings.length }]
          : [];
      })
      .sort(
        (a, b) =>
          b.halfStars - a.halfStars ||
          b.ratings - a.ratings ||
          a.name.localeCompare(b.name, "pt-BR"),
      )
      .slice(0, TOP_ITEMS),
  );
}

// O filme ou episódio visto mais vezes no ano.
function rewatched(c: Context) {
  const [top] = group(c.events, (e) => e.episodeId ?? e.titleId)
    .filter(([, events]) => events.length > 1)
    .sort(
      ([, a], [, b]) =>
        b.length - a.length || lastAt(b).localeCompare(lastAt(a)),
    );
  if (!top) return null;
  const [, events] = top;
  return {
    ...titleRef(c.byId.get(events[0].titleId)!),
    episodeId: events[0].episodeId,
    times: events.length,
  };
}

function marathon(c: Context) {
  const [top] = group(c.daily, (e) => e.day).sort(
    ([, a], [, b]) => b.length - a.length || minutesOf(b) - minutesOf(a),
  );
  if (!top || top[1].length < MIN_MARATHON_VIEWS) return null;
  const [day, events] = top;
  const [[titleId]] = group(events, (e) => e.titleId).sort(
    ([, a], [, b]) => b.length - a.length,
  );
  return {
    day,
    views: events.length,
    movies: events.filter((e) => e.episodeId === null).length,
    minutes: minutesOf(events),
    title: titleRef(c.byId.get(titleId)!),
  };
}

// Maior sequência de dias seguidos.
function streak(c: Context) {
  const days = [...new Set(c.daily.map((e) => e.day))].sort();
  let best = { days: 0, from: "", to: "" };
  let from = "";
  let length = 0;
  let previous = Number.NaN;
  for (const day of days) {
    const at = Date.parse(day);
    if (at - previous === 86_400_000) length += 1;
    else [from, length] = [day, 1];
    previous = at;
    if (length > best.days) best = { days: length, from, to: day };
  }
  return best.days >= MIN_STREAK_DAYS ? best : null;
}

// Dia da semana com mais tempo (0 = domingo).
function weekday(c: Context) {
  if (new Set(c.daily.map((e) => e.day)).size < MIN_WEEKDAY_DAYS) return null;
  const [top] = group(c.daily, (e) => String(new Date(e.day).getUTCDay()))
    .map(([day, events]) => ({
      weekday: Number(day),
      minutes: minutesOf(events),
      views: events.length,
    }))
    .sort(
      (a, b) =>
        b.minutes - a.minutes || b.views - a.views || a.weekday - b.weekday,
    );
  return { weekday: top.weekday, minutes: top.minutes };
}

// Primeiro e último registro do ano com dia certo.
function bookends(c: Context) {
  const list = c.events
    .filter((e) => e.precision !== "month")
    .sort((a, b) => a.watchedAt.localeCompare(b.watchedAt));
  if (list.length < 2) return null;
  const end = (e: RecapEvent) => ({
    ...titleRef(c.byId.get(e.titleId)!),
    episodeId: e.episodeId,
    day: e.day,
  });
  return { first: end(list[0]), last: end(list[list.length - 1]) };
}

function finishedSeries(c: Context) {
  const list = seen(c)
    .filter((s) => !s.title.isMovie && s.title.finished)
    .sort((a, b) => lastAt(b.events).localeCompare(lastAt(a.events)))
    .map((s) => titleRef(s.title));
  return or(list);
}

// Década de lançamento mais vista e o título mais antigo.
function era(c: Context) {
  const dated = seen(c)
    .map((s) => s.title)
    .filter((t) => t.releaseDate !== null)
    .sort((a, b) => a.releaseDate!.localeCompare(b.releaseDate!));
  if (dated.length === 0) return null;
  const [top] = group(dated, (t) => `${t.releaseDate!.slice(0, 3)}0`).sort(
    ([a, x], [b, y]) => y.length - x.length || b.localeCompare(a),
  );
  return {
    decade: Number(top[0]),
    titles: top[1].length,
    oldest: {
      ...titleRef(dated[0]),
      year: Number(dated[0].releaseDate!.slice(0, 4)),
    },
  };
}

// Idiomas originais (códigos do catálogo), só quando há mais de um.
function languages(c: Context) {
  const codes = seen(c).flatMap((s) => s.title.originalLanguage ?? []);
  const list = group(codes, (code) => code)
    .map(([code, all]) => ({ code, titles: all.length }))
    .sort((a, b) => b.titles - a.titles || a.code.localeCompare(b.code));
  return list.length > 1 ? list : null;
}

// Onde a nota do usuário mais se afastou da do público, na escala de 0 a 10.
function versusPublic(c: Context) {
  const [top] = seen(c)
    .flatMap((s) => {
      const ratings = ratingsOf(s.events);
      const { publicScore, publicVotes } = s.title;
      if (ratings.length === 0 || publicScore === null) return [];
      if (publicVotes < MIN_PUBLIC_VOTES) return [];
      const mine = average(ratings);
      return Math.abs(mine - publicScore) >= MIN_PUBLIC_GAP
        ? [{ ...titleRef(s.title), mine, public: publicScore }]
        : [];
    })
    .sort(
      (a, b) =>
        Math.abs(b.mine - b.public) - Math.abs(a.mine - a.public) ||
        a.titleId.localeCompare(b.titleId),
    );
  return top ?? null;
}

// "Amei" e "gostei" dizem a opinião, não a emoção: só entram quando o ano não
// teve outra reação.
const OPINIONS: readonly Reaction[] = ["amei", "gostei"];

// Reações aos itens vistos no ano.
function reaction(c: Context) {
  const feelings = c.reactions.filter((r) => !OPINIONS.includes(r.reaction));
  const counts = group(
    feelings.length > 0 ? feelings : c.reactions,
    (r) => r.reaction,
  )
    .map(([, list]) => ({
      reaction: list[0].reaction,
      total: list.length,
      list,
    }))
    .sort((a, b) => b.total - a.total || a.reaction.localeCompare(b.reaction));
  const [top, ...others] = counts;
  if (!top) return null;
  const [[titleId, list]] = group(top.list, (r) => r.titleId).sort(
    ([a, x], [b, y]) => y.length - x.length || a.localeCompare(b),
  );
  const title = c.byId.get(titleId);
  return {
    reaction: top.reaction,
    feeling: feelings.length > 0,
    total: top.total,
    title: title ? { ...titleRef(title), total: list.length } : null,
    others: others
      .slice(0, 3)
      .map(({ reaction, total }) => ({ reaction, total })),
  };
}

// Personagem mais votado. A mesma pessoa em outra série é outro personagem.
function character(c: Context) {
  const [top] = group(c.votes, (v) => `${v.titleId}:${v.personId}`).sort(
    ([a, x], [b, y]) => y.length - x.length || a.localeCompare(b),
  );
  if (!top || top[1].length < MIN_CHARACTER_VOTES) return null;
  const [vote] = top[1];
  const title = c.byId.get(vote.titleId);
  if (!title) return null;
  return {
    personId: vote.personId,
    personName: vote.personName,
    character: vote.character,
    votes: top[1].length,
    title: titleRef(title),
  };
}

function social(c: Context) {
  return c.social.comments + c.social.likesReceived > 0 ? c.social : null;
}

function profile(c: Context) {
  const views = c.events.length;
  if (views < MIN_PROFILE_VIEWS) return null;
  const titles = seen(c);
  const share = (part: number, total: number) => (total ? part / total : 0);
  const minutes = minutesOf(c.events);
  const series = titles.filter((s) => !s.title.isMovie);
  const days = new Set(c.daily.map((e) => e.day));
  // Dias do ano até o último registro, para o ano em curso não ser punido.
  const last = c.events.reduce((max, e) => (e.day > max ? e.day : max), "");
  const elapsed =
    (Date.parse(last) - Date.parse(`${last.slice(0, 4)}-01-01`)) / 86_400_000 +
    1;
  const items = new Set(c.events.map((e) => e.episodeId ?? e.titleId));
  const dated = titles.filter((s) => s.title.releaseDate !== null);
  return pickProfile({
    maratona: group(c.daily, (e) => e.day).filter(
      ([, list]) => list.length >= MARATHON_DAY_VIEWS,
    ).length,
    diario: share(days.size, elapsed),
    descoberta: new Set(titles.flatMap((s) => s.title.originalLanguage ?? []))
      .size,
    critica: share(
      titles.filter((s) => ratingsOf(s.events).length > 0).length,
      titles.length,
    ),
    fidelidade: share(
      Math.max(0, ...series.map((s) => minutesOf(s.events))),
      minutes,
    ),
    cinema: share(
      minutesOf(c.events.filter((e) => e.episodeId === null)),
      minutes,
    ),
    "maquina-do-tempo": share(
      dated.filter((s) => s.title.releaseDate! < "2000").length,
      dated.length,
    ),
    bis: share(views - items.size, views),
    emocao: share(c.reactions.length, views),
    conversa: c.social.comments,
  });
}

export const RECAP_BLOCKS = {
  watchTime,
  months,
  genres,
  topSeries: (c: Context) => or(ranking(c, false)),
  topMovies: (c: Context) => or(ranking(c, true)),
  favorites,
  rewatched,
  marathon,
  streak,
  weekday,
  bookends,
  finishedSeries,
  era,
  languages,
  versusPublic,
  reaction,
  character,
  social,
  profile,
};

export type RecapBlocks = {
  [K in keyof typeof RECAP_BLOCKS]: ReturnType<(typeof RECAP_BLOCKS)[K]>;
};
