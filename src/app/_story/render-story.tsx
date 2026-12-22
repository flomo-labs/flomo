import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { StoryCard } from "@/domain/story/get-story-card";
import {
  loadStoryAvatar,
  loadStoryPoster,
} from "@/infra/image/story-image-loader";
import { profileInitials } from "../_profile/initials";
import {
  HOLOFOTE_AVATAR,
  HOLOFOTE_POSTER,
  StoryHolofote,
} from "./story-holofote";
import {
  StoryTelaCheia,
  TELA_CHEIA_AVATAR,
  TELA_CHEIA_POSTER,
} from "./story-tela-cheia";
import { storyName } from "./story-text";
import { STORY_SIZE } from "./story-theme";

const FONTS = [
  ["Inter", "inter-500.ttf", 500],
  ["Inter", "inter-600.ttf", 600],
  ["Inter", "inter-700.ttf", 700],
  ["Inter", "inter-800.ttf", 800],
  ["Archivo Expanded", "archivo-expanded-800.ttf", 800],
] as const;

function loadFonts() {
  return Promise.all(
    FONTS.map(async ([name, file, weight]) => ({
      name,
      weight,
      style: "normal" as const,
      data: await readFile(join(process.cwd(), "src/app/_story/fonts", file)),
    })),
  );
}

// Lidas uma vez por instância do servidor.
let fonts: ReturnType<typeof loadFonts> | undefined;

// PNG 1080x1920 do story. Os bytes saem prontos (e não em stream), para uma
// falha na geração virar erro, e não uma imagem cortada.
export async function renderStory(card: StoryCard): Promise<ArrayBuffer> {
  const full = card.model === "tela-cheia";
  const [poster, avatar] = await Promise.all([
    loadStoryPoster(
      card.posterPath,
      full ? "original" : "w780",
      full ? TELA_CHEIA_POSTER : HOLOFOTE_POSTER,
    ),
    loadStoryAvatar(
      card.profile.avatarUrl,
      full ? TELA_CHEIA_AVATAR : HOLOFOTE_AVATAR,
      process.env.NEXT_PUBLIC_SUPABASE_URL,
    ),
  ]);
  const name = storyName(card.profile.displayName);
  const Layout = full ? StoryTelaCheia : StoryHolofote;
  fonts ??= loadFonts();
  const image = new ImageResponse(
    (
      <Layout
        card={card}
        name={name}
        initials={profileInitials(name, card.profile.handle)}
        poster={poster}
        avatar={avatar}
      />
    ),
    { ...STORY_SIZE, fonts: await fonts },
  );
  return image.arrayBuffer();
}
