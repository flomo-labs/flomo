"use server";

import { getTranslations } from "next-intl/server";
import {
  FRIEND_ACTIVITY_DEFAULT_PAGE_SIZE,
  friendActivityCursorSchema,
  type FriendActivityCursor,
} from "@/contracts/friend-activity";
import { listFriendActivity } from "@/domain/activity/friend-activity";
import { withUser } from "@/infra/db/client";
import { createFriendActivityRepository } from "@/infra/db/friend-activity-repository";
import { getCurrentUser } from "../_auth/session";
import { featureEnabled } from "../_early-access/feature";
import { loadFollowCounts } from "../_follow/queries";
import { toDrawerItem, type DrawerItem } from "./drawer-items";

export type DrawerPage =
  | {
      ok: true;
      items: DrawerItem[];
      hasMore: boolean;
      // Só importa com a lista vazia: separa "não segue ninguém" de "sem
      // atividade recente" (#738).
      followsAnyone: boolean;
    }
  | { ok: false };

// Uma página da atividade dos amigos para o drawer (#722). Só roda quando a
// pessoa abre o drawer ou pede mais (sem polling). O banco decide quem
// aparece; sem login ou sem a funcionalidade liberada, volta vazio.
export async function loadFriendActivityAction(
  after: FriendActivityCursor | null,
): Promise<DrawerPage> {
  const cursor = friendActivityCursorSchema.nullable().safeParse(after);
  if (!cursor.success) return { ok: false };
  const user = await getCurrentUser();
  if (!user || !(await featureEnabled("atividade-amigos"))) {
    return { ok: true, items: [], hasMore: false, followsAnyone: false };
  }
  try {
    const result = await withUser(user.claims, (tx) =>
      listFriendActivity(
        { activity: createFriendActivityRepository(tx) },
        { id: user.id },
        { limit: FRIEND_ACTIVITY_DEFAULT_PAGE_SIZE, after: cursor.data },
      ),
    );
    if (!result.ok) return { ok: false };
    const t = await getTranslations("FriendActivity");
    const items = result.value.events.map((e) =>
      toDrawerItem(e, (key, values) => t(key, values)),
    );
    return {
      ok: true,
      items,
      hasMore: items.length === FRIEND_ACTIVITY_DEFAULT_PAGE_SIZE,
      followsAnyone:
        items.length > 0 ||
        (await loadFollowCounts(user, user.id)).following > 0,
    };
  } catch (error) {
    console.error("Falha ao ler a atividade dos amigos:", error);
    return { ok: false };
  }
}
