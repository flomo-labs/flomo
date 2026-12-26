import type { SocialLink, UpdateProfileInput } from "@/contracts/profile";
import type { MedalSource } from "./medals";

// Perfil como aparece na página do perfil (função app.profile_card, migration
// 0017). De perfil privado de outra pessoa vêm só nome, handle e foto: `bio`
// vem nula e `canSeeDetails` falso.
export type ProfileView = {
  id: string;
  handle: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  isPrivate: boolean;
  canSeeDetails: boolean;
};

// Números do perfil (função app.profile_stats, migration 0016).
export type ProfileStats = {
  seriesCount: number;
  moviesCount: number;
  episodesCount: number;
  minutesWatched: number;
  ratingsCount: number;
};

// Porta de acesso aos perfis, implementada em infra/ (ADR-001). A
// implementação roda dentro do `withUser`, então o RLS também se aplica.
export interface ProfileRepository {
  // Algum outro perfil já usa este handle na forma sem `.` nem `_`?
  // Perfis privados de outros usuários podem não aparecer por causa do RLS;
  // nesse caso quem barra é o índice único, e `updateHandle` devolve "taken".
  isHandleTaken(
    normalizedHandle: string,
    exceptUserId: string,
  ): Promise<boolean>;

  updateHandle(
    userId: string,
    handle: string,
  ): Promise<"updated" | "taken" | "not_found">;

  // `null` se o handle não existe.
  findByHandle(handle: string): Promise<ProfileView | null>;

  // Links de redes sociais do perfil, com a visibilidade da bio
  // (`app.profile_links`, migration 0065); lista vazia quando não pode ver.
  getSocialLinks(profileId: string): Promise<SocialLink[]>;

  // O que as medalhas precisam (data de criação da conta e times do Rewatch),
  // com a visibilidade da bio (`app.profile_medals`, migration 0099); `null`
  // quando não pode ver.
  getMedalSource(profileId: string): Promise<MedalSource | null>;

  // `null` quando a função não responde (mesmas regras de visibilidade).
  getStats(profileId: string): Promise<ProfileStats | null>;

  updateDetails(
    userId: string,
    details: UpdateProfileInput,
  ): Promise<"updated" | "not_found">;

  // Grava (ou, com `null`, limpa) a foto do perfil. O banco só aceita
  // endereços de origem conhecida (migration 0060).
  setAvatarUrl(
    userId: string,
    avatarUrl: string | null,
  ): Promise<"updated" | "not_found">;
}

// Prepara a imagem enviada: confere que é uma foto de verdade (JPEG, PNG ou
// WebP), corrige a orientação, recorta o quadrado central, reduz e devolve
// WebP sem metadados (EXIF, GPS). `null` quando não é uma imagem aceita.
export interface AvatarProcessor {
  process(bytes: Uint8Array): Promise<Uint8Array | null>;
}

// Armazenamento das fotos, implementado em infra/ (ADR-001).
export interface AvatarStorage {
  // Guarda a foto já processada e devolve o endereço público dela.
  put(userId: string, webp: Uint8Array): Promise<{ url: string }>;
  // Apaga as fotos do usuário, menos a que tem este endereço (se houver).
  removeAll(userId: string, exceptUrl?: string): Promise<void>;
}
