import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { FindPeopleButton } from "@/components/follow/find-people-button";
import { ShelfSection } from "@/components/catalog/shelf-section";
import { FriendShelf } from "@/components/catalog/friend-shelf";
import type { FriendShelfKind } from "@/contracts/friend-shelves";
import type { MediaSegment } from "../_catalog/segments";
import { getCurrentUser } from "../_auth/session";
import { featureEnabled } from "../_early-access/feature";
import { loadFollowCounts } from "../_follow/queries";
import { getFriendShelves } from "./friend-shelves";

const SHELVES: { kind: FriendShelfKind; id: string; titleKey: string }[] = [
  { kind: "watched", id: "friends_watched", titleKey: "watched" },
  { kind: "trending", id: "friends_trending", titleKey: "trending" },
  { kind: "rated", id: "friends_rated", titleKey: "rated" },
];

// Prateleiras de amigos no Descobrir (#723, ADR-005): assistidos, em alta e
// bem avaliados por quem a pessoa segue. Só com a funcionalidade
// `atividade-amigos` liberada; cada prateleira some sem dados e, sem nenhuma,
// quem não segue ninguém vê um convite compacto (#738). Respeita o tipo
// escolhido na barra (séries ou filmes).
export async function FriendShelvesSection({
  media,
  labels,
}: {
  media: MediaSegment;
  labels: { expandLabel: string; collapseLabel: string };
}) {
  if (!(await featureEnabled("atividade-amigos"))) return null;
  const t = await getTranslations("FriendShelves");
  const data = await getFriendShelves();
  const wanted =
    media === "series" ? "tv" : media === "filmes" ? "movie" : null;
  const visible = SHELVES.map((s) => ({
    ...s,
    items: data[s.kind].filter((i) => !wanted || i.mediaType === wanted),
  })).filter((s) => s.items.length > 0);

  if (visible.length === 0) {
    if (await followsSomeone()) return null;
    return (
      <EmptyState
        compact
        title={t("followPrompt")}
        action={<FindPeopleButton label={t("followLink")} />}
      />
    );
  }
  return (
    <>
      {visible.map((s) => (
        <ShelfSection key={s.id} id={s.id} title={t(s.titleKey)} {...labels}>
          <FriendShelf items={s.items} showAverage={s.kind === "rated"} />
        </ShelfSection>
      ))}
    </>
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
