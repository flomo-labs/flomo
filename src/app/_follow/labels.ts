import type { getTranslations } from "next-intl/server";
import type { FollowButtonLabels } from "@/components/follow/follow-button";
import type { RemoveFollowerLabels } from "@/components/follow/remove-follower-dialog";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

type FollowTranslator = Awaited<
  ReturnType<typeof getTranslations<"seguidores">>
>;

// Textos do `FollowButton` (perfil e listas); `{name}` é preenchido no cliente.
export function followButtonLabels(tf: FollowTranslator): FollowButtonLabels {
  return {
    follow: tf("follow"),
    followBack: tf("followBack"),
    following: tf("following"),
    requested: tf("requested"),
    followAria: tf("followAria", { name: "{name}" }),
    followBackAria: tf("followBackAria", { name: "{name}" }),
    unfollowAria: tf("unfollowAria", { name: "{name}" }),
    cancelAria: tf("cancelAria", { name: "{name}" }),
    nowFollowing: tf("nowFollowing", { name: "{name}" }),
    nowRequested: tf("nowRequested", { name: "{name}" }),
    unfollowed: tf("unfollowed", { name: "{name}" }),
    cancelled: tf("cancelled", { name: "{name}" }),
    failed: tf("failed"),
    rateLimited: RATE_LIMITED_MESSAGE,
    blocked: tf("blockedFollow"),
    unfollowConfirmTitle: tf("unfollowConfirmTitle", { name: "{name}" }),
    unfollowConfirmDescription: tf("unfollowConfirmDescription", {
      name: "{name}",
    }),
    unfollowConfirm: tf("unfollowConfirm"),
    unfollowCancel: tf("unfollowCancel"),
  };
}

// Textos do `RemoveFollowerDialog` e do item do menu (lista de seguidores do dono); `{name}` é preenchido no cliente.
export function removeFollowerLabels(
  tf: FollowTranslator,
): RemoveFollowerLabels {
  return {
    menuItem: tf("removeFollower"),
    confirmTitle: tf("removeFollowerTitle", { name: "{name}" }),
    confirmDescription: tf("removeFollowerDescription", { name: "{name}" }),
    confirm: tf("removeFollowerConfirm"),
    cancel: tf("removeFollowerCancel"),
    removed: tf("followerRemoved", { name: "{name}" }),
    failed: tf("failed"),
  };
}
