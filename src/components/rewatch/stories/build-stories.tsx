import type { ReactNode } from "react";
import type { Reaction } from "@/contracts/reaction";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import type { RewatchText } from "../format";
import { BookendsStory } from "./bookends-story";
import { CharacterStory } from "./character-story";
import { arrangeCredits } from "./credits";
import { CreditsRoll } from "./credits-roll";
import { EmotionStory } from "./emotion-story";
import { EraStory } from "./era-story";
import { FavoritesStory } from "./favorites-story";
import { GenresStory } from "./genres-story";
import { HoursStory } from "./hours-story";
import { MarathonStory } from "./marathon-story";
import { MonthsStory } from "./months-story";
import { OpeningStory } from "./opening-story";
import { ProfileStory } from "./profile-story";
import { selectStories, storyTone } from "./select-stories";
import { SeriesStory } from "./series-story";
import type { Story, StoryId } from "./story";
import { VersusStory } from "./versus-story";

type CastMember = {
  name: string;
  character: string | null;
  profilePath: string | null;
};

// Monta os stories do ano com o texto pronto do servidor. Fora do 9:16 o texto
// fica no quadro do design, no meio do palco.
export function buildStories({
  recap,
  text,
  name,
  names,
  cast,
}: {
  recap: YearRecap;
  text: RewatchText;
  name: string | null;
  names: Record<Reaction, string>;
  // Elenco do título do personagem do ano, para os créditos.
  cast: readonly CastMember[];
}): Story[] {
  const { t } = text;
  const { year, character } = recap;
  const roll = character
    ? arrangeCredits(
        {
          person: character.personName,
          character: character.character ?? character.personName,
        },
        cast,
      )
    : { credits: [], winner: 0 };
  const photo =
    cast.find((m) => m.name === character?.personName)?.profilePath ?? null;

  const box = (body: ReactNode) => <div className="rewatch-box">{body}</div>;
  // Cada bloco só vira story com dado (`selectStories`), daí os `!`.
  const body: Record<StoryId, () => ReactNode> = {
    opening: () => box(<OpeningStory text={text} year={year} name={name} />),
    hours: () =>
      box(<HoursStory text={text} year={year} watchTime={recap.watchTime!} />),
    months: () => (
      <MonthsStory
        text={text}
        months={recap.months!}
        streak={recap.streak}
        weekday={recap.weekday}
      />
    ),
    marathon: () =>
      box(<MarathonStory text={text} marathon={recap.marathon!} />),
    genres: () => box(<GenresStory text={text} genres={recap.genres!} />),
    series: () => box(<SeriesStory text={text} recap={recap} />),
    favorites: () =>
      box(
        <FavoritesStory
          text={text}
          favorites={recap.favorites!}
          rewatched={recap.rewatched}
        />,
      ),
    emotion: () =>
      box(
        <EmotionStory
          text={text}
          year={year}
          reaction={recap.reaction!}
          names={names}
        />,
      ),
    character: () => (
      <>
        {box(
          <CharacterStory
            text={text}
            year={year}
            character={character!}
            photo={photo}
          />,
        )}
        <CreditsRoll credits={roll.credits} />
      </>
    ),
    bookends: () =>
      box(<BookendsStory text={text} bookends={recap.bookends!} />),
    era: () => (
      <EraStory text={text} era={recap.era!} languages={recap.languages} />
    ),
    versus: () => box(<VersusStory text={text} versus={recap.versusPublic!} />),
    profile: () => (
      <ProfileStory
        text={text}
        recap={recap}
        profile={recap.profile!}
        names={names}
      />
    ),
  };
  const label = (id: StoryId) => {
    if (id === "profile") return t("stories.card.label");
    if (id === "series" && !recap.topSeries) return t("stories.movies.label");
    if (id === "emotion" && !recap.reaction?.feeling) {
      return t("stories.emotion.neutralLabel");
    }
    return t(`stories.${id}.label`);
  };
  return selectStories(recap, roll.winner).map((scene) => ({
    ...scene,
    tone: storyTone(scene),
    label: label(scene.id),
    body: body[scene.id](),
  }));
}
