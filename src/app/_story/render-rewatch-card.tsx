import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { rewatchText } from "@/components/rewatch/format";
import { reactionLabels } from "@/components/rewatch/reaction-labels";
import { storyPosters } from "@/components/rewatch/stories/select-stories";
import { cardFacts } from "@/components/rewatch/viewer-profile/card-facts";
import type { RewatchMedal } from "@/contracts/rewatch-card";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import type { ViewerProfileId } from "@/domain/recap/profile";
import { loadStoryPoster } from "@/infra/image/story-image-loader";
import {
  REWATCH_AVATAR,
  REWATCH_MEDAL_SIDE,
  REWATCH_POSTER,
  RewatchCard,
} from "./rewatch-card";
import { loadImageOwner, type OwnerProfile } from "./rewatch-owner";
import { storyFonts } from "./story-fonts";
import { STORY_SIZE } from "./story-theme";

const POSTERS = 3;

// O gerador não lê WebP: a insígnia vira PNG no tamanho final.
async function loadInsignia(id: ViewerProfileId, medal: RewatchMedal) {
  const folder = medal === "original" ? "" : "uma-cor";
  const file = await readFile(
    join(process.cwd(), "public/insignias", folder, `${id}-768.webp`),
  );
  const png = await sharp(file)
    .resize(REWATCH_MEDAL_SIDE, REWATCH_MEDAL_SIDE)
    .png()
    .toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

// PNG 1080x1920 da imagem de compartilhar do Rewatch (#1023).
export async function renderRewatchCard({
  recap,
  id,
  medal,
  owner,
}: {
  recap: YearRecap;
  id: ViewerProfileId;
  medal: RewatchMedal;
  // Nulo para esconder nome e foto.
  owner: OwnerProfile | null;
}): Promise<ArrayBuffer> {
  const [text, names, insignia, posters, imageOwner] = await Promise.all([
    rewatchText(),
    reactionLabels(),
    loadInsignia(id, medal),
    Promise.all(
      storyPosters(recap)
        .slice(0, POSTERS)
        .map((path) => loadStoryPoster(path, "w342", REWATCH_POSTER)),
    ),
    loadImageOwner(owner, REWATCH_AVATAR),
  ]);
  const { t } = text;
  const image = new ImageResponse(
    <RewatchCard
      id={id}
      medal={medal}
      brand={t("stories.card.brand", { year: recap.year }).toUpperCase()}
      site={t("stories.card.site")}
      team={t("profile.name", { name: t(`profile.list.${id}.name`) })}
      phrase={t(`profile.list.${id}.phrase`)}
      insignia={insignia}
      posters={posters}
      facts={cardFacts(recap, text, names)}
      owner={imageOwner}
    />,
    { ...STORY_SIZE, fonts: await storyFonts() },
  );
  return image.arrayBuffer();
}
