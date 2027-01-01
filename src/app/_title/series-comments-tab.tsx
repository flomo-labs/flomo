import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CommentBlock } from "@/app/_comments/comment-block";
import { getCommentLabels } from "@/app/_comments/labels";
import { getCommentOverview, getMyComments } from "@/app/_comments/state";
import { getCurrentUser } from "@/app/_auth/session";
import { getOwnProfile } from "@/app/_profile/queries";
import { textLinkVariants } from "@/components/text-link";
import { Card } from "@/components/ui/card";
import { isProvisionalHandle } from "@/contracts/profile";

// Aba Comentários da série (#1217): escrever e ler os da série ali mesmo. Os de
// cada temporada seguem no painel, aberto pelo cabeçalho dela.
export async function SeriesCommentsTab({
  titleId,
  loginHref,
}: {
  titleId: string;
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
  const handle =
    profile && !isProvisionalHandle(profile.handle) ? profile.handle : null;
  return (
    <section aria-label={t("title")}>
      <Card>
        <CommentBlock
          scope={{ titleId }}
          own={mine.comments.filter((c) => !c.seasonId && !c.episodeId)}
          me={{
            handle,
            displayName: profile?.displayName ?? null,
            avatarUrl: profile?.avatarUrl ?? null,
          }}
          labels={labels}
        />
      </Card>
    </section>
  );
}
