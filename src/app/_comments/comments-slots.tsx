import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SeasonCommentsButton } from "@/components/comments/season-comments-button";
import { textLinkVariants } from "@/components/text-link";
import { isProvisionalHandle } from "@/contracts/profile";
import { getCurrentUser } from "../_auth/session";
import { getOwnProfile } from "../_profile/queries";
import { CommentsTab, type CommentsTabScope } from "./comments-tab";
import { FOCUS_PARAM } from "./focus-param";
import { getCommentLabels } from "./labels";
import { OpenFocusedComment } from "./open-focused-comment";
import { getCommentOverview, getFocusedComment, getMyComments } from "./state";

// Peças de servidor dos comentários na tela do título. Todas precisam do
// `CommentsTargetProvider` acima.

export type CommentSeason = {
  seasonId: string;
  seasonNumber: number;
  // Há episódio lançado por ver (ou nenhum visto).
  unfinished: boolean;
};

export async function SeasonCommentsSlot({
  titleId,
  seasonId,
  targetName,
}: {
  titleId: string;
  seasonId: string;
  targetName: string;
}) {
  const [t, view] = await Promise.all([
    getTranslations("Comments"),
    getCommentOverview(titleId),
  ]);
  if (view.kind !== "ok") return null;
  const count =
    view.counts.find((c) => c.seasonId === seasonId && !c.episodeId)?.count ??
    0;
  return (
    <SeasonCommentsButton
      seasonId={seasonId}
      count={count}
      ariaLabel={t("openFor", { target: targetName })}
    />
  );
}

export async function CommentsTabSlot({
  titleId,
  isMovie,
  seasons,
  loginHref,
}: {
  titleId: string;
  isMovie: boolean;
  seasons: CommentSeason[];
  loginHref: string;
}) {
  const [t, user, view] = await Promise.all([
    getTranslations("Comments"),
    getCurrentUser(),
    getCommentOverview(titleId),
  ]);
  if (view.kind === "anonymous" || !user) {
    return (
      <p>
        <Link href={loginHref} className={textLinkVariants()}>
          {t("login")}
        </Link>
      </p>
    );
  }
  const [labels, mine, profile] = await Promise.all([
    getCommentLabels(),
    getMyComments(titleId),
    getOwnProfile(user).catch(() => null),
  ]);
  if (view.kind !== "ok" || mine.kind !== "ok") {
    return <p className="text-muted-foreground">{t("unavailable")}</p>;
  }
  const countOf = (seasonId: string | null) =>
    view.counts.find((c) => c.seasonId === seasonId && !c.episodeId)?.count ??
    0;
  const scope = (
    seasonId: string | null,
    name: string,
    unfinished: boolean,
  ): CommentsTabScope => ({
    seasonId,
    name,
    countLabel: t("count", { count: countOf(seasonId) }),
    unfinished: unfinished
      ? { title: t("unfinishedTitle", { target: name }) }
      : null,
  });
  const handle =
    profile && !isProvisionalHandle(profile.handle) ? profile.handle : null;
  return (
    <CommentsTab
      titleId={titleId}
      scopes={[
        scope(null, isMovie ? t("title") : t("series"), false),
        ...seasons.map((s) =>
          scope(
            s.seasonId,
            s.seasonNumber === 0
              ? t("specials")
              : t("season", { number: s.seasonNumber }),
            s.unfinished,
          ),
        ),
      ]}
      own={mine.comments}
      me={{
        handle,
        displayName: profile?.displayName ?? null,
        avatarUrl: profile?.avatarUrl ?? null,
      }}
      labels={{
        title: t("title"),
        scope: t("scope"),
        unfinishedHint: t("unfinishedHint"),
        reveal: t("reveal"),
      }}
      commentLabels={labels}
    />
  );
}

// Link da atividade dos amigos (#747): comentário de episódio leva à página
// dele, e o do título ou de temporada abre a aba Comentários aqui. Apagado ou invisível,
// a tela abre como sempre.
export async function FocusedCommentSlot({
  titleId,
  searchParams,
}: {
  titleId: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const id = (await searchParams)[FOCUS_PARAM];
  if (typeof id !== "string") return null;
  const comment = await getFocusedComment(id);
  if (!comment || comment.titleId !== titleId) return null;
  if (comment.episodeId) {
    redirect(`/episodio/${comment.episodeId}?${FOCUS_PARAM}=${comment.id}`);
  }
  return <OpenFocusedComment comment={comment} />;
}
