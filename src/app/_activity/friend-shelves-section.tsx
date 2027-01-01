import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { FindPeopleButton } from "@/components/follow/find-people-button";
import { ShelfSection } from "@/components/catalog/shelf-section";
import { FriendShelf } from "@/components/catalog/friend-shelf";
import type { FriendShelfKind } from "@/contracts/friend-shelves";
import { getTitlePosterActions } from "../_catalog/poster-actions";
import type { MediaSegment } from "../_catalog/segments";
import { getCurrentUser } from "../_auth/session";
import { featureEnabled } from "../_early-access/feature";
import { loadFollowCounts } from "../_follow/queries";
import { getFriendShelves, type FriendShelves } from "./friend-shelves";

const SHELF_IDS: Record<FriendShelfKind, string> = {
  watched: "friends_watched",
  trending: "friends_trending",
  rated: "friends_rated",
};

// Itens da prateleira no tipo escolhido na barra (séries ou filmes).
function ofMedia(items: FriendShelves[FriendShelfKind], media: MediaSegment) {
  const wanted =
    media === "series" ? "tv" : media === "filmes" ? "movie" : null;
  return items.filter((i) => !wanted || i.mediaType === wanted);
}

// Uma prateleira de amigos no Descobrir (#723, ADR-005): assistidos, em alta ou
// bem avaliados por quem a pessoa segue. Só com a funcionalidade
// `atividade-amigos` liberada, e some sem dados. Cada uma é uma seção à parte
// para a pessoa poder ordenar e ocultar (#113).
export async function FriendShelfSection({
  kind,
  media,
  labels,
}: {
  kind: FriendShelfKind;
  media: MediaSegment;
  labels: { expandLabel: string; collapseLabel: string };
}) {
  if (!(await featureEnabled("atividade-amigos"))) return null;
  const items = ofMedia((await getFriendShelves())[kind], media);
  if (items.length === 0) return null;
  const t = await getTranslations("FriendShelves");
  return (
    <ShelfSection id={SHELF_IDS[kind]} title={t(kind)} {...labels}>
      <FriendShelf
        items={items}
        showAverage={kind === "rated"}
        actions={await getTitlePosterActions(items)}
      />
    </ShelfSection>
  );
}

// Sem nenhuma prateleira de amigos, quem não segue ninguém vê um convite
// compacto (#738).
export async function FriendFollowPrompt({ media }: { media: MediaSegment }) {
  if (!(await featureEnabled("atividade-amigos"))) return null;
  const data = await getFriendShelves();
  if (Object.values(data).some((items) => ofMedia(items, media).length > 0)) {
    return null;
  }
  if (await followsSomeone()) return null;
  const t = await getTranslations("FriendShelves");
  return (
    <EmptyState
      compact
      title={t("followPrompt")}
      action={<FindPeopleButton label={t("followLink")} />}
    />
  );
}

// Na dúvida (sem login ou falha na leitura) o convite não aparece.
async function followsSomeone() {
  const user = await getCurrentUser();
  if (!user) return true;
  try {
    return (await loadFollowCounts(user, user.id)).following > 0;
  } catch (error) {
    console.error("Falha ao contar quem a pessoa segue:", error);
    return true;
  }
}
