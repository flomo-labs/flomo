import "server-only";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import { rewatchText } from "@/components/rewatch/format";
import { reactionLabels } from "@/components/rewatch/reaction-labels";
import {
  rankedTitles,
  storyTone,
} from "@/components/rewatch/stories/select-stories";
import type { StoryScene } from "@/components/rewatch/stories/story";
import type { RewatchShareStory } from "@/contracts/rewatch-card";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { loadStoryPoster } from "@/infra/image/story-image-loader";
import { loadImageOwner, type OwnerProfile } from "./rewatch-owner";
import { BookendsImage } from "./rewatch/bookends-image";
import { CharacterImage, PORTRAIT } from "./rewatch/character-image";
import { EmotionImage } from "./rewatch/emotion-image";
import { EraImage } from "./rewatch/era-image";
import { FavoritesImage } from "./rewatch/favorites-image";
import { GenresImage } from "./rewatch/genres-image";
import { HoursImage } from "./rewatch/hours-image";
import { MarathonImage } from "./rewatch/marathon-image";
import { MonthsImage } from "./rewatch/months-image";
import { px } from "./rewatch/scale";
import { SeriesImage } from "./rewatch/series-image";
import { StoryImageFrame } from "./rewatch/story-image-frame";
import { IMAGE_TONES, type ImageTone } from "./rewatch/tones";
import { VersusImage } from "./rewatch/versus-image";
import { storyFonts } from "./story-fonts";
import { STORY_SIZE } from "./story-theme";

const posters = (paths: (string | null)[], width: number) =>
  Promise.all(
    paths.map((path) =>
      loadStoryPoster(path, "w342", {
        width: px(width),
        height: px(width * 1.5),
      }),
    ),
  );

const poster = async (path: string | null, width: number) =>
  (await posters([path], width))[0];

// PNG 1080x1920 de um story do Rewatch (#1023). `scene` vem de `selectStories`,
// então o bloco dela tem dado, daí os `!`.
export async function renderRewatchStory({
  recap,
  scene,
  showRating,
  owner,
  // Foto de quem interpreta o personagem do ano.
  photoPath,
}: {
  recap: YearRecap;
  scene: StoryScene & { id: RewatchShareStory };
  showRating: boolean;
  // Nulo para esconder nome e foto.
  owner: OwnerProfile | null;
  photoPath: string | null;
}): Promise<ArrayBuffer> {
  const [text, names, imageOwner] = await Promise.all([
    rewatchText(),
    reactionLabels(),
    loadImageOwner(owner, px(26)),
  ]);
  const { year } = recap;
  // A saída do túnel usa o âmbar, como no quadro aprovado.
  const toneName = scene.id === "era" ? "amber" : storyTone(scene);
  const tone = IMAGE_TONES[toneName as keyof typeof IMAGE_TONES];
  const common = { text, tone };

  const body: Record<RewatchShareStory, () => Promise<ReactNode>> = {
    hours: async () => (
      <HoursImage {...common} year={year} watchTime={recap.watchTime!} />
    ),
    months: async () => (
      <MonthsImage
        {...common}
        months={recap.months!}
        streak={recap.streak}
        weekday={recap.weekday}
      />
    ),
    marathon: async () => (
      <MarathonImage
        {...common}
        marathon={recap.marathon!}
        poster={await poster(recap.marathon!.title.posterPath, 72)}
      />
    ),
    genres: async () => <GenresImage {...common} genres={recap.genres!} />,
    series: async () => (
      <SeriesImage
        {...common}
        recap={recap}
        posters={await posters(
          rankedTitles(recap).map((title) => title.posterPath),
          40,
        )}
      />
    ),
    favorites: async () => (
      <FavoritesImage
        {...common}
        favorites={recap.favorites!}
        rewatched={recap.rewatched}
        showRating={showRating}
        posters={await posters(
          recap.favorites!.slice(0, 3).map((title) => title.posterPath),
          98,
        )}
      />
    ),
    emotion: async () => (
      <EmotionImage
        {...common}
        year={year}
        reaction={recap.reaction!}
        names={names}
        poster={await poster(recap.reaction!.title?.posterPath ?? null, 98)}
      />
    ),
    character: async () => (
      <CharacterImage
        {...common}
        year={year}
        character={recap.character!}
        photo={await loadStoryPoster(photoPath, "w342", {
          width: PORTRAIT,
          height: PORTRAIT,
        })}
      />
    ),
    bookends: async () => (
      <BookendsImage
        {...common}
        bookends={recap.bookends!}
        posters={await posters(
          [recap.bookends!.first.posterPath, recap.bookends!.last.posterPath],
          104,
        )}
      />
    ),
    era: async () => (
      <EraImage {...common} era={recap.era!} languages={recap.languages} />
    ),
    versus: async () => (
      <VersusImage
        {...common}
        versus={recap.versusPublic!}
        poster={await poster(recap.versusPublic!.posterPath, 128)}
      />
    ),
  };

  const image = new ImageResponse(
    <StoryImageFrame
      tone={tone satisfies ImageTone}
      brand={text.t("stories.card.brand", { year }).toUpperCase()}
      site={text.t("stories.card.site")}
      owner={imageOwner}
    >
      {await body[scene.id]()}
    </StoryImageFrame>,
    { ...STORY_SIZE, fonts: await storyFonts() },
  );
  return image.arrayBuffer();
}
