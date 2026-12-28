import { muteInputSchema, unmuteInputSchema } from "@/contracts/mute";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type { MuteDeps, MutedPerson } from "./ports";

// Silenciar (#800). Regras em docs/regras-de-negocio.md, seção Moderação.
// O conteúdo some só para quem silenciou, por filtro nas leituras; o vínculo
// de seguir não muda e a pessoa silenciada não é avisada.

export type MuteErrorCode =
  "INVALID_INPUT" | "CANNOT_MUTE_SELF" | "PROFILE_NOT_FOUND";

// Silenciar de novo quem já está silenciado não é erro (duplo clique).
export async function muteUser(
  deps: MuteDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<Record<string, never>, MuteErrorCode>> {
  const parsed = muteInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pessoa inválida.");
  const { profileId } = parsed.data;
  if (profileId === user.id) {
    return fail("CANNOT_MUTE_SELF", "Você não pode silenciar a si mesmo.");
  }
  if ((await deps.mutes.insert(user.id, profileId)) === "not_found") {
    return fail("PROFILE_NOT_FOUND", "Perfil não encontrado.");
  }
  return ok({});
}

export async function unmuteUser(
  deps: MuteDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<Record<string, never>, "INVALID_INPUT">> {
  const parsed = unmuteInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pessoa inválida.");
  await deps.mutes.delete(user.id, parsed.data.profileId);
  return ok({});
}

export async function listMutedPeople(
  deps: MuteDeps,
  user: AuthenticatedUser,
): Promise<Result<{ people: MutedPerson[] }, never>> {
  return ok({ people: await deps.mutes.list(user.id) });
}

// O usuário logado silenciou esta pessoa? A tela do perfil usa para o menu.
export async function hasMuted(
  deps: MuteDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<{ muted: boolean }, "INVALID_INPUT">> {
  const parsed = muteInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pessoa inválida.");
  return ok({
    muted: await deps.mutes.exists(user.id, parsed.data.profileId),
  });
}
