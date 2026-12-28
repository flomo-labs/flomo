import "server-only";
import { hasMuted, listMutedPeople } from "@/domain/mute/mute";
import { withUser } from "@/infra/db/client";
import { createMuteRepository } from "@/infra/db/mute-repository";
import type { CurrentUser } from "../_auth/session";

export async function loadHasMuted(
  user: CurrentUser,
  profileId: string,
): Promise<boolean> {
  const result = await withUser(user.claims, (tx) =>
    hasMuted(
      { mutes: createMuteRepository(tx) },
      { id: user.id },
      { profileId },
    ),
  );
  return result.ok && result.value.muted;
}

export async function loadMutedPeople(user: CurrentUser) {
  const result = await withUser(user.claims, (tx) =>
    listMutedPeople({ mutes: createMuteRepository(tx) }, { id: user.id }),
  );
  // Esta leitura não tem erro de negócio (`never`).
  return result.ok ? result.value.people : [];
}
