import "server-only";
import { loadStoryAvatar } from "@/infra/image/story-image-loader";
import { profileInitials } from "../_profile/initials";
import type { ImageOwner } from "./rewatch/story-image-frame";
import { storyName } from "./story-text";

export type OwnerProfile = {
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
};

// Quem compartilha, para o rodapé das imagens do Rewatch.
export async function loadImageOwner(
  owner: OwnerProfile | null,
  avatarSide: number,
): Promise<ImageOwner | null> {
  if (!owner) return null;
  const name = storyName(owner.displayName);
  return {
    // Na imagem o nome de usuário vai com arroba, como no story.
    name: name ?? `@${owner.handle}`,
    initials: profileInitials(name, owner.handle),
    avatar: await loadStoryAvatar(
      owner.avatarUrl,
      avatarSide,
      process.env.NEXT_PUBLIC_SUPABASE_URL,
    ),
  };
}
