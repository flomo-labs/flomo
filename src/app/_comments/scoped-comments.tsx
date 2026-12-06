import { getTranslations } from "next-intl/server";
import { CommentsDisclosure } from "@/components/comments/comments-disclosure";
import { ScopedCommentBlock } from "./scoped-comment-block";
import { commentsFor, getMyComments } from "./state";

// Comentários de uma temporada ou de um episódio: um botão "Comentários" que
// abre o bloco (o mesmo do título) sob demanda. Visitante não vê o botão (o
// convite para entrar já está na seção do título) e, se os próprios
// comentários não carregarem, também não: o bloco precisa deles. Os textos do
// bloco vêm do `CommentLabelsProvider`, que precisa estar acima (uma vez por
// página, não uma vez por episódio).
export async function ScopedComments({
  titleId,
  seasonId,
  episodeId,
  targetName,
}: {
  titleId: string;
  seasonId?: string;
  episodeId?: string;
  // "Temporada 2", "Episódio 3": nome acessível do botão.
  targetName: string;
}) {
  const [t, view] = await Promise.all([
    getTranslations("Comments"),
    getMyComments(titleId),
  ]);
  if (view.kind !== "ok") return null;
  const scope = { titleId, seasonId, episodeId };
  return (
    <CommentsDisclosure
      label={t("title")}
      ariaLabel={t("openFor", { target: targetName })}
    >
      <ScopedCommentBlock
        scope={scope}
        own={commentsFor(view.comments, { seasonId, episodeId })}
      />
    </CommentsDisclosure>
  );
}
