import type { NotificationType } from "@/contracts/notification";
import type { CommentTarget, Notification } from "@/domain/notification/ports";

// Uma notificação pronta para a tela (#826): texto e destino já resolvidos no
// servidor, só com dados simples (vai por Server Action ao navegador).
export type NotificationView = {
  id: string;
  type: NotificationType;
  // Nome de quem agiu (negrito na frase); nulo nos avisos da moderação.
  actorName: string | null;
  actorHandle: string | null;
  actorAvatarUrl: string | null;
  // Resto da frase, sem o nome ("curtiu seu comentário").
  text: string;
  // Aonde a notificação leva; nulo quando não há para onde ir.
  href: string | null;
  // Só no pedido de seguir ainda pendente: mostra Aceitar e Recusar.
  followRequesterId: string | null;
  createdAt: string;
  read: boolean;
};

export type NotificationPageView = {
  items: NotificationView[];
  nextCursor: { createdAt: string; id: string } | null;
};

export const MODERATION_NOTICES_PATH = "/avisos-da-moderacao";

// Destino de cada tipo (#826): perfil de quem agiu, comentários do título ou
// do episódio, avisos da moderação. A denúncia analisada não tem tela própria.
export function notificationHref(
  n: Pick<Notification, "type" | "actor" | "targetId">,
  commentTargets: ReadonlyMap<string, CommentTarget>,
  profilePath: (handle: string) => string,
): string | null {
  switch (n.type) {
    case "follow_request":
    case "new_follower":
    case "follow_accepted":
      return n.actor ? profilePath(n.actor.handle) : null;
    case "comment_like": {
      const target = n.targetId ? commentTargets.get(n.targetId) : undefined;
      if (!target) return null;
      return target.episodeId
        ? `/episodio/${target.episodeId}#comentarios`
        : `/titulo/${target.titleId}#comentarios`;
    }
    case "moderation_notice":
    case "moderation_sanction":
      return MODERATION_NOTICES_PATH;
    case "report_outcome":
      return null;
  }
}

// Chave da frase (sem o nome) no catálogo `Notificacoes.types`.
export function notificationTextKey(
  n: Pick<Notification, "type" | "actorCount">,
):
  | "followRequest"
  | "newFollower"
  | "followAccepted"
  | "commentLike"
  | "commentLikeMany"
  | "moderationNotice"
  | "moderationSanction"
  | "reportOutcome" {
  switch (n.type) {
    case "follow_request":
      return "followRequest";
    case "new_follower":
      return "newFollower";
    case "follow_accepted":
      return "followAccepted";
    case "comment_like":
      return n.actorCount > 1 ? "commentLikeMany" : "commentLike";
    case "moderation_notice":
      return "moderationNotice";
    case "moderation_sanction":
      return "moderationSanction";
    case "report_outcome":
      return "reportOutcome";
  }
}

export function actorDisplayName(
  actor: { handle: string; displayName: string | null } | null,
): string | null {
  if (!actor) return null;
  return actor.displayName?.trim() || actor.handle;
}
