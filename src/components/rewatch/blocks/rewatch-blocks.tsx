import { Children, type ReactNode } from "react";
import { getStarLabels } from "@/components/star-labels";
import { StarRating } from "@/components/star-rating";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import {
  capitalize,
  dayLabel,
  monthName,
  weekdayName,
  type RewatchText,
} from "../format";
import { reactionLabels } from "../reaction-labels";
import { ProfileCard } from "../viewer-profile/profile-card";
import { BookendsCard } from "./bookends-card";
import { Figures } from "./figures";
import { GenresCard } from "./genres-card";
import { PosterRowCard } from "./poster-row-card";
import { RewatchCard } from "./rewatch-card";
import { RhythmCard } from "./rhythm-card";

// Fileira de cartões: um embaixo do outro no celular, lado a lado no desktop.
// Cartão sem dado não existe, e os que sobram dividem a largura.
function Row({ children }: { children: ReactNode }) {
  return Children.toArray(children).length > 0 ? (
    <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:gap-5">
      {children}
    </div>
  ) : null;
}

const FAVORITES = 5;

// Todos os blocos do Rewatch, na ordem do design. Quem não tem dado some.
export async function RewatchBlocks({
  recap,
  text,
}: {
  recap: YearRecap;
  text: RewatchText;
}) {
  const { t, nf, time, score } = text;
  const reactions = await reactionLabels();
  const posterAlt = (name: string) => t("posterAlt", { title: name });
  const b = (chunks: ReactNode) => <b>{chunks}</b>;
  const {
    watchTime,
    months,
    marathon,
    streak,
    weekday,
    genres,
    topSeries,
    favorites,
    topMovies,
    rewatched,
    reaction,
    character,
    bookends,
    finishedSeries,
    era,
    languages,
    versusPublic,
    social,
    profile,
  } = recap;

  const wholeDays = Math.floor((watchTime?.minutes ?? 0) / 1440);
  const day = weekday && capitalize(weekdayName(weekday.weekday));
  const again =
    rewatched && !favorites?.some((f) => f.titleId === rewatched.titleId)
      ? rewatched
      : null;

  return (
    <>
      <Row>
        {watchTime ? (
          <RewatchCard
            label={t("time.label")}
            display={time(watchTime.minutes)}
            size="giant"
            accent
            note={[
              wholeDays > 1 && t("wholeDays", { count: wholeDays }),
              watchTime.episodes > 0 &&
                t("episodes", { count: watchTime.episodes }),
              watchTime.movies > 0 && t("movies", { count: watchTime.movies }),
            ]
              .filter(Boolean)
              .join(" · ")}
          />
        ) : null}
        {months ? (
          <RhythmCard
            label={t("rhythm.label")}
            display={t("rhythm.display", {
              month: capitalize(monthName(months.best)),
            })}
            hint={t("rhythm.hint")}
            months={months.list.map((m) => {
              const name = monthName(m.month);
              const base = { month: capitalize(name), time: time(m.minutes) };
              return {
                name,
                initial: name.charAt(0).toUpperCase(),
                time: base.time,
                minutes: m.minutes,
                best: m.month === months.best,
                champion: t("rhythm.champion", { month: name }),
                summary: m.title
                  ? t("rhythm.monthTitle", { ...base, title: m.title.name })
                  : t("rhythm.month", base),
                title: m.title,
              };
            })}
          />
        ) : null}
      </Row>
      <Row>
        {marathon ? (
          <RewatchCard
            tone="plum"
            label={t("marathon.label")}
            display={marathonCount(text, marathon)}
            size="xl"
            note={t("marathon.note", {
              day: dayLabel(marathon.day),
              title: marathon.title.name,
            })}
          />
        ) : null}
        {streak ? (
          <RewatchCard
            label={t("streak.label")}
            display={t("days", { count: streak.days })}
            size="xl"
            note={[t("streak.note"), day && t("streak.weekday", { day })]
              .filter(Boolean)
              .join(" ")}
          />
        ) : day ? (
          <RewatchCard
            label={t("streak.label")}
            display={day}
            note={t("streak.weekdayOnly")}
          />
        ) : null}
        {genres ? (
          <GenresCard
            label={t("genres.label")}
            items={genres.all.map((g) => ({
              ...g,
              count: t("titles", { count: g.titles }),
            }))}
          />
        ) : null}
      </Row>
      <Row>
        {topSeries ? (
          <PosterRowCard
            label={t("series.label")}
            note={t("series.note")}
            items={topSeries.map((s, i) => ({
              ...s,
              posterAlt: posterAlt(s.name),
              detail: t("series.rank", { rank: i + 1, time: time(s.minutes) }),
            }))}
          />
        ) : null}
        {favorites || again ? (
          <PosterRowCard
            label={t("favorites.label")}
            note={t(favorites ? "favorites.note" : "favorites.againNote")}
            items={[
              ...(await Promise.all(
                (favorites ?? [])
                  .slice(0, again ? FAVORITES - 1 : FAVORITES)
                  .map(async (f) => ({
                    ...f,
                    posterAlt: posterAlt(f.name),
                    detail: (
                      <StarRating
                        size="sm"
                        starClassName="text-accent-text"
                        value={f.halfStars}
                        labels={await getStarLabels(
                          t("favorites.stars", {
                            stars: nf.format(Math.round(f.halfStars) / 2),
                          }),
                        )}
                      />
                    ),
                  })),
              )),
              ...(again
                ? [
                    {
                      ...again,
                      posterAlt: posterAlt(again.name),
                      detail: t("times", { count: again.times }),
                    },
                  ]
                : []),
            ]}
          />
        ) : topMovies ? (
          <PosterRowCard
            label={t("favorites.moviesLabel")}
            note={t("favorites.moviesNote")}
            items={topMovies.map((m) => ({
              ...m,
              posterAlt: posterAlt(m.name),
              detail: t("times", { count: m.views }),
            }))}
          />
        ) : null}
      </Row>
      <Row>
        {reaction ? (
          <RewatchCard
            tone="pink"
            label={t(
              reaction.feeling ? "reaction.label" : "reaction.neutralLabel",
            )}
            display={reactions[reaction.reaction]}
            note={[
              t("reaction.total", { count: reaction.total }),
              reaction.others.length > 0 &&
                `${reaction.others
                  .slice(0, 2)
                  .map((o) => `${reactions[o.reaction]} ${nf.format(o.total)}`)
                  .join(", ")}.`,
            ]
              .filter(Boolean)
              .join(" ")}
          />
        ) : null}
        {character ? (
          <RewatchCard
            label={t("character.label")}
            display={character.character ?? character.personName}
            size="sm"
            note={t("character.note", {
              title: character.title.name,
              count: character.votes,
            })}
          />
        ) : null}
        {bookends || finishedSeries ? (
          <BookendsCard
            text={text}
            bookends={bookends}
            finished={finishedSeries?.length ?? 0}
          />
        ) : null}
        {era ? (
          <RewatchCard
            label={t("era.label")}
            display={t("era.display", { decade: era.decade })}
            note={[
              t("era.oldest", {
                title: era.oldest.name,
                year: era.oldest.year,
              }),
              languages && t("era.languages", { count: languages.length }),
            ]
              .filter(Boolean)
              .join(" ")}
          />
        ) : null}
      </Row>
      <Row>
        {versusPublic ? (
          <RewatchCard label={t("versus.label")}>
            <p className="text-lg leading-snug">
              {t.rich("versus.text", {
                b,
                title: versusPublic.name,
                mine: score(versusPublic.mine),
                public: score(versusPublic.public),
              })}
            </p>
            <p className="text-sm text-rewatch-soft">{t("versus.source")}</p>
          </RewatchCard>
        ) : null}
        {social ? (
          <RewatchCard label={t("social.label")}>
            <Figures
              items={[
                {
                  value: social.comments,
                  label: t("social.comments", { count: social.comments }),
                },
                {
                  value: social.likesReceived,
                  label: t("social.likes", { count: social.likesReceived }),
                },
              ]
                .filter((item) => item.value > 0)
                .map((item) => ({ ...item, value: nf.format(item.value) }))}
            />
          </RewatchCard>
        ) : null}
        {profile ? (
          <ProfileCard text={text} year={recap.year} id={profile.id} />
        ) : null}
      </Row>
      {profile ? null : (
        <RewatchCard label={t("more.title")} note={t("more.description")} />
      )}
    </>
  );
}

// "11 ep.", "4 filmes" ou "9 ep. + 2 filmes".
function marathonCount(
  { t }: RewatchText,
  { views, movies }: NonNullable<YearRecap["marathon"]>,
) {
  if (movies === 0) return t("marathon.episodes", { count: views });
  if (movies === views) return t("movies", { count: movies });
  return t("marathon.mixed", { episodes: views - movies, movies });
}
