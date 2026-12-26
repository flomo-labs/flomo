import { sql } from "drizzle-orm";
import type { ViewerProfileId } from "@/domain/recap/profile";
import type { Tx } from "./client";

// Guarda o time do Rewatch de quem está logado (`app.record_rewatch_team`,
// migration 0099); `null` apaga o registro do ano.
export async function recordRewatchTeam(
  tx: Tx,
  year: number,
  team: ViewerProfileId | null,
) {
  await tx.execute(sql`select app.record_rewatch_team(${year}, ${team})`);
}
