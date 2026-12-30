import type { FriendActivityEvent } from "@/domain/activity/ports";
import { formatStars } from "@/domain/rating/format";
import { FOCUS_PARAM } from "../_comments/focus-param";

// Item do drawer de atividade (#722) já pronto para a tela: o texto sai
// traduzido do servidor, então o componente do cliente não precisa de i18n.
export type DrawerItem = {
  key: string;
  kind: FriendActivityEvent["kind"];
  actor: {
    handle: string;
    name: string;
    avatarUrl: string | null;
    displayName: string | null;
  };
  // "assistiu", "comentou em", "curtiu 3 comentários, o último em".
  verb: string;
  titleName: string;
  titleHref: string;
  // "T1 E1 a T1 E3", "T2 E5"; vazio em filme.
  range: string | null;
  // Nota do amigo (meias estrelas já formatadas, ex.: "4,5").
  stars: string | null;
  // Voto em personagem: "#TeamTed" (brincadeira, não é hashtag de verdade).
  team: string | null;
  // Comentário (ou o aviso de spoiler no lugar dele).
  comment: { text: string; spoiler: boolean; href: string } | null;
  occurredAt: string;
  // Cursor para a página seguinte, a partir deste item.
  cursor: { cursorAt: string; eventKey: string };
};

export type Translate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

function range(e: FriendActivityEvent, t: Translate): string | null {
  const { from, to } = e;
  if (!from || !to) return null;
  if (from.season === to.season && from.episode === to.episode) {
    return t("rangeOne", { season: from.season, episode: from.episode });
  }
  return t("range", {
    fromSeason: from.season,
    fromEpisode: from.episode,
    toSeason: to.season,
    toEpisode: to.episode,
  });
}

// "Ted Lasso" vira "#TeamTed": brincadeira com o primeiro nome do personagem,
// sem letras fora de A-Z e números (não é uma hashtag de verdade).
export function teamTag(name: string | null): string {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  const clean = first.normalize("NFD").replace(/[^A-Za-z0-9]/g, "");
  return clean ? `#Team${clean[0].toUpperCase()}${clean.slice(1)}` : "";
}

export function toDrawerItem(e: FriendActivityEvent, t: Translate): DrawerItem {
  const comment = e.comment
    ? {
        text: e.comment.containsSpoilers ? t("spoiler") : e.comment.body,
        spoiler: e.comment.containsSpoilers,
        href: `/titulo/${e.title.id}?${FOCUS_PARAM}=${e.comment.id}`,
      }
    : null;
  return {
    key: e.eventKey,
    kind: e.kind,
    actor: {
      handle: e.actor.handle,
      name: e.actor.displayName ?? e.actor.handle,
      displayName: e.actor.displayName,
      avatarUrl: e.actor.avatarUrl,
    },
    verb: t(`verb.${e.kind}`, { count: e.itemCount }),
    titleName: e.title.name,
    titleHref: `/titulo/${e.title.id}`,
    range: e.kind === "watched" || e.kind === "vote" ? range(e, t) : null,
    team: teamTag(e.characterName) || null,
    stars: e.halfStars !== null ? formatStars(e.halfStars) : null,
    comment,
    occurredAt: e.occurredAt.toISOString(),
    cursor: { cursorAt: e.cursorAt, eventKey: e.eventKey },
  };
}
