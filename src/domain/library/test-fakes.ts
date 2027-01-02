import type { MediaType, TitleStatus } from "../catalog/types";
import type {
  LibraryEpisode,
  FollowingItem,
  UpcomingItem,
  LibraryItem,
  LibraryRepository,
  NewWatchEvent,
  WatchedItem,
} from "./ports";
import { type LibraryStatus, PROGRESS_PRECISIONS } from "./values";

// Biblioteca em memória para os testes de domínio (sem banco). Imita o que o
// banco garante: a PK do progresso e a ordem de exibição dos anteriores.

export const NOW = new Date("2026-10-16T15:00:00Z");
export const USER = { id: "11111111-1111-4111-8111-111111111111" };

export type FakeEpisode = LibraryEpisode;
type StoredEvent = NewWatchEvent & { id: string; userId: string };

export function createFakeLibrary(catalog: {
  titles?: Record<string, MediaType>;
  episodes?: FakeEpisode[];
  // Situação de cada série no catálogo (padrão: "unknown").
  titleStatus?: Record<string, TitleStatus>;
  // Data de lançamento de cada filme no catálogo (padrão: sem data).
  releaseDates?: Record<string, string>;
}) {
  const titles = catalog.titles ?? {};
  const episodes = catalog.episodes ?? [];
  const statuses = new Map<string, LibraryStatus>();
  const hiddenTitles = new Set<string>();
  const progress = new Map<string, Date | null>();
  const events: StoredEvent[] = [];
  let nextId = 1;
  // Rodadas: `since` é o número do primeiro registro que conta nela.
  const rounds = new Map<
    string,
    { number: number; startedAt: Date; since: number }[]
  >();

  const key = (userId: string, id: string) => `${userId}:${id}`;

  const titleOf = (episodeId: string) =>
    episodes.find((e) => e.id === episodeId)?.titleId ?? "";
  const roundsOf = (userId: string, titleId: string) =>
    rounds.get(key(userId, titleId)) ?? [];
  const sequence = (e: StoredEvent) => Number(e.id.slice(-12));
  const countsSince = (e: StoredEvent, since: number) =>
    !e.source.startsWith("import") && sequence(e) >= since;
  // Visto agora: com rodada, visto na rodada atual.
  const seen = (userId: string, episodeId: string) => {
    if (!progress.has(key(userId, episodeId))) return false;
    const current = roundsOf(userId, titleOf(episodeId)).at(-1);
    return (
      !current ||
      events.some(
        (e) =>
          e.userId === userId &&
          e.episodeId === episodeId &&
          countsSince(e, current.since),
      )
    );
  };

  const repo: LibraryRepository = {
    async findEpisode(id) {
      const e = episodes.find((x) => x.id === id);
      return e
        ? {
            id: e.id,
            titleId: e.titleId,
            seasonNumber: e.seasonNumber,
            episodeNumber: e.episodeNumber,
            airDate: e.airDate,
          }
        : null;
    },
    async findTitleMediaType(titleId) {
      return titles[titleId] ?? null;
    },
    async findTitleReleaseDate(titleId) {
      return catalog.releaseDates?.[titleId] ?? null;
    },
    async listSeasonEpisodes(userId, titleId, seasonNumber) {
      return episodes
        .filter((e) => e.titleId === titleId && e.seasonNumber === seasonNumber)
        .sort((a, b) => a.episodeNumber - b.episodeNumber)
        .map((e) => ({
          id: e.id,
          airDate: e.airDate,
          watched: seen(userId, e.id),
        }));
    },
    async listLibrary(
      userId,
      { statuses: wanted, hidden },
      _locale,
      today,
      options,
    ) {
      const items: LibraryItem[] = [];
      for (const [k, status] of statuses) {
        const [owner, titleId] = k.split(":");
        if (owner !== userId || (wanted && !wanted.includes(status))) continue;
        if (hiddenTitles.has(k) !== hidden) continue;
        const mediaType = titles[titleId];
        if (!mediaType) continue;
        if (options?.mediaType && options.mediaType !== mediaType) continue;
        const released = episodes.filter(
          (e) =>
            e.titleId === titleId &&
            e.seasonNumber > 0 &&
            (e.airDate === null || e.airDate <= today),
        );
        items.push({
          titleId,
          mediaType,
          status,
          title: titleId,
          posterPath: null,
          progress:
            mediaType === "tv"
              ? {
                  released: released.length,
                  watched: released.filter((e) => seen(userId, e.id)).length,
                }
              : null,
          seriesEnded: false,
          next: null,
        });
      }
      return options?.limit ? items.slice(0, options.limit) : items;
    },
    async listFollowing(userId, _locale, today, limitPerType) {
      // A ordem real (subir ao adicionar, marcar ou sair episódio novo) é
      // testada no banco; aqui vale a ordem em que as situações foram dadas.
      const out: FollowingItem[] = [];
      for (const [k, status] of [...statuses].reverse()) {
        const [owner, titleId] = k.split(":");
        if (owner !== userId || hiddenTitles.has(k)) continue;
        const mediaType = titles[titleId];
        if (mediaType === "movie") {
          if (status === "watchlist") {
            out.push({
              titleId,
              mediaType,
              title: titleId,
              posterPath: null,
              backdropPath: null,
              runtime: null,
              seasonProgress: null,
              next: null,
            });
          }
          continue;
        }
        if (mediaType !== "tv") continue;
        if (status !== "watching" && status !== "watchlist") continue;
        const regular = episodes
          .filter((e) => e.titleId === titleId && e.seasonNumber > 0)
          .sort(
            (a, b) =>
              a.seasonNumber - b.seasonNumber ||
              a.episodeNumber - b.episodeNumber,
          );
        const last = regular.filter((e) => seen(userId, e.id)).at(-1);
        const next = regular.find(
          (e) =>
            !seen(userId, e.id) &&
            (e.airDate === null || e.airDate <= today) &&
            (!last ||
              e.seasonNumber > last.seasonNumber ||
              (e.seasonNumber === last.seasonNumber &&
                e.episodeNumber > last.episodeNumber)),
        );
        if (!next) continue;
        out.push({
          titleId,
          mediaType,
          title: titleId,
          posterPath: null,
          backdropPath: null,
          runtime: null,
          seasonProgress: null,
          next: {
            episodeId: next.id,
            seasonNumber: next.seasonNumber,
            episodeNumber: next.episodeNumber,
            episodeName: null,
          },
        });
      }
      const count = { tv: 0, movie: 0 };
      return out.filter((i) => ++count[i.mediaType] <= limitPerType);
    },
    async listUpcoming(userId, _locale, today, { limit, after }) {
      const out: UpcomingItem[] = [];
      for (const [k, status] of statuses) {
        const [owner, titleId] = k.split(":");
        if (owner !== userId || hiddenTitles.has(k)) continue;
        const mediaType = titles[titleId];
        if (mediaType === "movie") {
          const date = catalog.releaseDates?.[titleId];
          if (status === "watchlist" && date && date >= today) {
            out.push({
              titleId,
              mediaType,
              title: titleId,
              posterPath: null,
              date,
              next: null,
            });
          }
          continue;
        }
        if (mediaType !== "tv") continue;
        if (status !== "watching" && status !== "watchlist") continue;
        const regular = episodes
          .filter((e) => e.titleId === titleId && e.seasonNumber > 0)
          .sort(
            (a, b) =>
              a.seasonNumber - b.seasonNumber ||
              a.episodeNumber - b.episodeNumber,
          );
        const last = regular
          .filter((e) => progress.has(key(userId, e.id)))
          .at(-1);
        const next = regular.find(
          (e) =>
            e.airDate !== null &&
            e.airDate >= today &&
            (!last ||
              e.seasonNumber > last.seasonNumber ||
              (e.seasonNumber === last.seasonNumber &&
                e.episodeNumber > last.episodeNumber)),
        );
        if (!next || next.airDate === null) continue;
        out.push({
          titleId,
          mediaType,
          title: titleId,
          posterPath: null,
          date: next.airDate,
          next: {
            episodeId: next.id,
            seasonNumber: next.seasonNumber,
            episodeNumber: next.episodeNumber,
            episodeName: null,
          },
        });
      }
      return out
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) || a.titleId.localeCompare(b.titleId),
        )
        .filter(
          (i) =>
            !after ||
            i.date > after.date ||
            (i.date === after.date && i.titleId > after.titleId),
        )
        .slice(0, limit);
    },
    async listUpcomingRange(userId, _locale, { from, to }) {
      const inRange = (date: string | null | undefined): date is string =>
        !!date && date >= from && date <= to;
      const out: UpcomingItem[] = [];
      for (const [k, status] of statuses) {
        const [owner, titleId] = k.split(":");
        if (owner !== userId || hiddenTitles.has(k)) continue;
        const mediaType = titles[titleId];
        const base = { titleId, title: titleId, posterPath: null };
        if (mediaType === "movie") {
          const date = catalog.releaseDates?.[titleId];
          if (status === "watchlist" && inRange(date)) {
            out.push({ ...base, mediaType, date, next: null });
          }
          continue;
        }
        if (mediaType !== "tv") continue;
        if (status !== "watching" && status !== "watchlist") continue;
        for (const e of episodes) {
          if (e.titleId !== titleId || e.seasonNumber === 0) continue;
          if (!inRange(e.airDate) || seen(userId, e.id)) continue;
          out.push({
            ...base,
            mediaType,
            date: e.airDate,
            next: {
              episodeId: e.id,
              seasonNumber: e.seasonNumber,
              episodeNumber: e.episodeNumber,
              episodeName: null,
            },
          });
        }
      }
      return out.sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.titleId.localeCompare(b.titleId) ||
          (a.next?.seasonNumber ?? 0) - (b.next?.seasonNumber ?? 0) ||
          (a.next?.episodeNumber ?? 0) - (b.next?.episodeNumber ?? 0),
      );
    },
    async getTitleState(userId, titleId) {
      const items = new Map<string | null, WatchedItem>();
      // O histórico fica em ordem de gravação: do mais recente ao mais antigo.
      for (const e of [...events].reverse()) {
        if (e.userId !== userId || e.titleId !== titleId) continue;
        const record = {
          eventId: e.id,
          watchedAt: e.watchedAt,
          precision: e.precision,
          round:
            (e.source.startsWith("import")
              ? undefined
              : roundsOf(userId, titleId).findLast(
                  (r) => sequence(e) >= r.since,
                )?.number) ?? 1,
        };
        const item = items.get(e.episodeId);
        if (item) item.records.push(record);
        else
          items.set(e.episodeId, {
            ...record,
            episodeId: e.episodeId,
            records: [record],
          });
      }
      return {
        status: statuses.get(key(userId, titleId)) ?? null,
        hidden: hiddenTitles.has(key(userId, titleId)),
        watched: [...items.values()],
        rounds: roundsOf(userId, titleId).map(({ number, startedAt }) => ({
          number,
          startedAt,
        })),
      };
    },
    async upsertTitleStatus(userId, titleId, status, replaceable) {
      const current = statuses.get(key(userId, titleId));
      if (!current || replaceable.includes(current)) {
        statuses.set(key(userId, titleId), status);
      }
    },
    async addTitleIfAbsent(userId, titleId, status) {
      if (statuses.has(key(userId, titleId))) return false;
      statuses.set(key(userId, titleId), status);
      return true;
    },
    async setTitleStatus(userId, titleId, status) {
      statuses.set(key(userId, titleId), status);
    },
    async setTitleHidden(userId, titleId, hidden) {
      if (!statuses.has(key(userId, titleId))) return false;
      if (hidden) hiddenTitles.add(key(userId, titleId));
      else hiddenTitles.delete(key(userId, titleId));
      return true;
    },
    async findTitleStatusesInLibrary(userId, titleIds) {
      return titleIds.flatMap((titleId) => {
        const status = statuses.get(key(userId, titleId));
        return status
          ? [
              {
                titleId,
                status,
                hidden: hiddenTitles.has(key(userId, titleId)),
              },
            ]
          : [];
      });
    },
    async findRecommendationSeeds(userId, limit) {
      return [
        ...new Set(
          events.filter((e) => e.userId === userId).map((e) => e.titleId),
        ),
      ].slice(0, limit);
    },
    async findSeenTitleIds(userId, titleIds, options) {
      return titleIds.filter(
        (titleId) =>
          (options?.includeLibrary && statuses.has(key(userId, titleId))) ||
          statuses.get(key(userId, titleId)) === "watched" ||
          events.some((e) => e.userId === userId && e.titleId === titleId) ||
          episodes.some(
            (e) => e.titleId === titleId && progress.has(key(userId, e.id)),
          ),
      );
    },
    async removeTitle(userId, titleId) {
      statuses.delete(key(userId, titleId));
      hiddenTitles.delete(key(userId, titleId));
    },
    async listPreviousUnwatched(userId, episode, today) {
      return episodes
        .filter(
          (e) =>
            e.titleId === episode.titleId &&
            e.seasonNumber > 0 &&
            (e.seasonNumber < episode.seasonNumber ||
              (e.seasonNumber === episode.seasonNumber &&
                e.episodeNumber < episode.episodeNumber)) &&
            (e.airDate === null || e.airDate <= today) &&
            !seen(userId, e.id),
        )
        .sort(
          (a, b) =>
            a.seasonNumber - b.seasonNumber ||
            a.episodeNumber - b.episodeNumber,
        )
        .map((e) => ({ id: e.id, airDate: e.airDate }));
    },
    async listUnwatchedReleased(userId, titleId, today) {
      return episodes
        .filter(
          (e) =>
            e.titleId === titleId &&
            e.seasonNumber > 0 &&
            (e.airDate === null || e.airDate <= today) &&
            !seen(userId, e.id),
        )
        .map((e) => ({
          seasonNumber: e.seasonNumber,
          episodeNumber: e.episodeNumber,
        }));
    },
    async insertProgress(userId, _titleId, rows) {
      const inserted: string[] = [];
      for (const r of rows) {
        if (seen(userId, r.episodeId)) continue;
        progress.set(key(userId, r.episodeId), r.watchedAt);
        inserted.push(r.episodeId);
      }
      return inserted;
    },
    async insertEvents(userId, newEvents) {
      for (const e of newEvents) {
        events.push({
          ...e,
          userId,
          id: `00000000-0000-4000-8000-${String(nextId++).padStart(12, "0")}`,
        });
      }
    },
    async findCurrentRound(userId, titleId) {
      const current = roundsOf(userId, titleId).at(-1);
      return current
        ? { number: current.number, startedAt: current.startedAt }
        : null;
    },
    async insertRound(userId, titleId, number) {
      const list = roundsOf(userId, titleId);
      if (list.some((r) => r.number === number)) return;
      rounds.set(key(userId, titleId), [
        ...list,
        { number, startedAt: NOW, since: nextId },
      ]);
    },
    async deleteRound(userId, titleId, number) {
      rounds.set(
        key(userId, titleId),
        roundsOf(userId, titleId).filter((r) => r.number !== number),
      );
    },
    async hasRoundRecords(userId, titleId) {
      const current = roundsOf(userId, titleId).at(-1);
      return (
        !!current &&
        events.some(
          (e) =>
            e.userId === userId &&
            e.titleId === titleId &&
            countsSince(e, current.since),
        )
      );
    },
    async hasMovieEvent(userId, titleId) {
      return events.some(
        (e) =>
          e.userId === userId && e.titleId === titleId && e.episodeId === null,
      );
    },
    async getSeriesProgress(userId, titleId, today) {
      const released = episodes.filter(
        (e) =>
          e.titleId === titleId &&
          e.seasonNumber > 0 &&
          (e.airDate === null || e.airDate <= today),
      );
      return {
        catalogStatus: catalog.titleStatus?.[titleId] ?? "unknown",
        released: released.length,
        watched: released.filter((e) => seen(userId, e.id)).length,
      };
    },
    async hasEpisodeProgress(userId, episodeId) {
      return progress.has(key(userId, episodeId));
    },
    async findLatestEventId(userId, target) {
      const match = events.filter(
        (e) =>
          e.userId === userId &&
          ("episodeId" in target
            ? e.episodeId === target.episodeId &&
              roundsOf(userId, e.titleId).every((r) => countsSince(e, r.since))
            : e.titleId === target.titleId && e.episodeId === null),
      );
      return match.at(-1)?.id;
    },
    async deleteEvent(userId, eventId) {
      const i = events.findIndex(
        (e) => e.userId === userId && e.id === eventId,
      );
      if (i < 0) return undefined;
      const [removed] = events.splice(i, 1);
      return { episodeId: removed.episodeId, titleId: removed.titleId };
    },
    async countEpisodeEvents(userId, episodeId) {
      return events.filter(
        (e) => e.userId === userId && e.episodeId === episodeId,
      ).length;
    },
    async deleteEpisodeProgress(userId, episodeId) {
      progress.delete(key(userId, episodeId));
    },
    async findEventCatalogDate(userId, eventId) {
      const e = events.find((x) => x.userId === userId && x.id === eventId);
      if (!e) return undefined;
      const episode = episodes.find((x) => x.id === e.episodeId);
      return {
        catalogDate: episode
          ? episode.airDate
          : (catalog.releaseDates?.[e.titleId] ?? null),
      };
    },
    async updateEventDate(userId, eventId, watchedAt, precision, source) {
      const e = events.find((x) => x.userId === userId && x.id === eventId);
      if (!e) return undefined;
      e.watchedAt = watchedAt;
      e.precision = precision;
      if (e.source === "live" || e.source === "backfill") e.source = source;
      return { episodeId: e.episodeId };
    },
    async refreshProgressDate(userId, episodeId) {
      if (!progress.has(key(userId, episodeId))) return;
      const dates = events
        .filter(
          (e) =>
            e.userId === userId &&
            e.episodeId === episodeId &&
            PROGRESS_PRECISIONS.includes(e.precision) &&
            e.watchedAt,
        )
        .map((e) => e.watchedAt!.getTime());
      progress.set(
        key(userId, episodeId),
        dates.length ? new Date(Math.max(...dates)) : null,
      );
    },
  };

  return {
    deps: { library: repo, now: () => NOW },
    status: (titleId: string, userId = USER.id) =>
      statuses.get(key(userId, titleId)),
    setStatus: (titleId: string, status: LibraryStatus, userId = USER.id) =>
      statuses.set(key(userId, titleId), status),
    progress: (episodeId: string, userId = USER.id) =>
      progress.get(key(userId, episodeId)),
    watched: (userId = USER.id) =>
      [...progress.keys()]
        .filter((k) => k.startsWith(`${userId}:`))
        .map((k) => k.slice(userId.length + 1)),
    libraryCount: () => statuses.size,
    events,
  };
}
