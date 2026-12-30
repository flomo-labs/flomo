import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CommentsPreview } from "@/components/comments/comments-preview";
import { SeasonCommentsButton } from "@/components/comments/season-comments-button";
import { SectionHeader } from "@/components/section-header";
import { textLinkVariants } from "@/components/text-link";
import { isProvisionalHandle } from "@/contracts/profile";
import { formatCommentDate } from "@/lib/format-comment-date";
import { getCurrentUser } from "../_auth/session";
import { getOwnProfile } from "../_profile/queries";
import { CommentsPanel, type CommentsPanelScope } from "./comments-panel";
import { FOCUS_PARAM } from "./focus-param";
import { getCommentLabels } from "./labels";
import { OpenFocusedComment } from "./open-focused-comment";
import { getCommentOverview, getFocusedComment, getMyComments } from "./state";

// Peças de servidor dos comentários na tela do título. Todas precisam do
// `CommentsPanelProvider` acima.

export type CommentSeason = {
  seasonId: string;
  seasonNumber: number;
  // Há episódio lançado por ver (ou nenhum visto).
  unfinished: boolean;
};

export async function CommentsPreviewSlot({
  titleId,
  loginHref,
}: {
  titleId: string;
  loginHref: string;
}) {
  const [t, view] = await Promise.all([
    getTranslations("Comments"),
    getCommentOverview(titleId),
  ]);
  if (view.kind !== "ok") {
    return (
      <section className="flex flex-col gap-2" aria-labelledby="comentarios">
        <SectionHeader id="comentarios" title={t("title")} />
        {view.kind === "anonymous" ? (
          <p>
            <Link href={loginHref} className={textLinkVariants()}>
              {t("login")}
            </Link>
          </p>
        ) : (
          <p className="text-muted-foreground">{t("unavailable")}</p>
        )}
      </section>
    );
  }
  // Série e temporadas: o que o painel mostra (episódios ficam fora).
  const total = view.counts.reduce(
    (sum, c) => (c.episodeId ? sum : sum + c.count),
    0,
  );
  return (
    <CommentsPreview
      total={total}
      items={view.preview.map((c) => ({
        id: c.id,
        body: c.body,
        date: formatCommentDate(c.createdAt),
        name:
          c.author?.displayName ??
          (c.author ? `@${c.author.handle}` : t("anonymousAuthor")),
        handle: c.author?.handle ?? null,
        displayName: c.author?.displayName ?? null,
        avatarUrl: c.author?.avatarUrl ?? null,
      }))}
      labels={{
        title: t("title"),
        seeAll: t("seeAll"),
        openAll: t("openAll"),
      }}
    />
  );
}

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

export async function CommentsPanelSlot({
  titleId,
  isMovie,
  seasons,
}: {
  titleId: string;
  isMovie: boolean;
  seasons: CommentSeason[];
}) {
  const user = await getCurrentUser();
  if (!user) return null;
  const [t, labels, view, mine, profile] = await Promise.all([
    getTranslations("Comments"),
    getCommentLabels(),
    getCommentOverview(titleId),
    getMyComments(titleId),
    getOwnProfile(user).catch(() => null),
  ]);
  if (view.kind !== "ok" || mine.kind !== "ok") return null;
  const countOf = (seasonId: string | null) =>
    view.counts.find((c) => c.seasonId === seasonId && !c.episodeId)?.count ??
    0;
  const scope = (
    seasonId: string | null,
    name: string,
    unfinished: boolean,
  ): CommentsPanelScope => ({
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
    <CommentsPanel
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
        close: t("close"),
        scope: t("scope"),
        unfinishedHint: t("unfinishedHint"),
        reveal: t("reveal"),
      }}
      commentLabels={labels}
    />
  );
}

// Link da atividade dos amigos (#747): comentário de episódio leva à página
// dele, e o do título ou de temporada abre o painel aqui. Apagado ou invisível,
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
