import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type {
  AvatarProcessor,
  AvatarStorage,
  ProfileRepository,
} from "./ports";

// Tamanho máximo do arquivo recebido. O navegador já recorta e reduz a foto
// antes de enviar, então o normal é bem menos; acima disso é abuso ou foto
// que não passou pelo recorte. Também respeita o limite de 1 MB do corpo das
// Server Actions do Next.
export const AVATAR_MAX_INPUT_BYTES = 900_000;

export type AvatarErrorCode =
  | "FILE_REQUIRED"
  | "FILE_TOO_LARGE"
  | "INVALID_IMAGE"
  | "PROFILE_NOT_FOUND";

type Deps = {
  profiles: ProfileRepository;
  avatars: AvatarStorage;
  processor: AvatarProcessor;
};

// Troca a foto do perfil pela enviada: valida, reprocessa (quadrado 256 px em
// WebP, sem metadados), guarda, aponta o perfil para ela e só então apaga as
// anteriores (uma falha no meio nunca deixa o perfil sem foto válida).
export async function changeAvatar(
  deps: Deps,
  user: AuthenticatedUser,
  file: { bytes: Uint8Array } | null,
): Promise<Result<{ avatarUrl: string }, AvatarErrorCode>> {
  if (!file || file.bytes.byteLength === 0) {
    return fail("FILE_REQUIRED", "Escolha uma foto.");
  }
  if (file.bytes.byteLength > AVATAR_MAX_INPUT_BYTES) {
    return fail("FILE_TOO_LARGE", "A foto é grande demais. Escolha outra.");
  }
  const webp = await deps.processor.process(file.bytes);
  if (!webp) {
    return fail("INVALID_IMAGE", "Use uma foto JPEG, PNG ou WebP.");
  }
  const { url } = await deps.avatars.put(user.id, webp);
  const outcome = await deps.profiles.setAvatarUrl(user.id, url);
  if (outcome === "not_found") {
    await deps.avatars.removeAll(user.id);
    return fail("PROFILE_NOT_FOUND", "Perfil não encontrado.");
  }
  await deps.avatars.removeAll(user.id, url);
  return ok({ avatarUrl: url });
}

// Tira a foto: o perfil volta ao avatar padrão (iniciais) e os arquivos saem
// do armazenamento. Sem foto, não faz nada.
export async function removeAvatar(
  deps: Pick<Deps, "profiles" | "avatars">,
  user: AuthenticatedUser,
): Promise<Result<null, "PROFILE_NOT_FOUND">> {
  const outcome = await deps.profiles.setAvatarUrl(user.id, null);
  if (outcome === "not_found") {
    return fail("PROFILE_NOT_FOUND", "Perfil não encontrado.");
  }
  await deps.avatars.removeAll(user.id);
  return ok(null);
}
