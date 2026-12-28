"use server";

import { revalidatePath } from "next/cache";
import { muteUser, unmuteUser, type MuteErrorCode } from "@/domain/mute/mute";
import { fail, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { createMuteRepository } from "@/infra/db/mute-repository";
import { getCurrentUser } from "../_auth/session";

// Camada fina (ADR-004), como em `_block/actions.ts`.

export type MuteActionResult = Result<
  Record<string, never>,
  MuteErrorCode | "UNAUTHENTICATED"
>;

type UseCase = (
  deps: { mutes: ReturnType<typeof createMuteRepository> },
  user: { id: string },
  input: unknown,
) => Promise<Result<Record<string, never>, MuteErrorCode>>;

async function run(
  useCase: UseCase,
  input: unknown,
): Promise<MuteActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  const result = await withUser(user.claims, (tx) =>
    useCase({ mutes: createMuteRepository(tx) }, { id: user.id }, input),
  );
  if (result.ok) {
    revalidatePath("/perfil/[handle]", "page");
    revalidatePath("/configuracoes/privacidade");
  }
  return result;
}

export async function mute(input: unknown) {
  return run(muteUser, input);
}

export async function unmute(input: unknown) {
  return run(unmuteUser, input);
}
