import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ShelfSection } from "@/components/catalog/shelf-section";
import { FriendShelf } from "@/components/catalog/friend-shelf";
import type { FriendShelfKind } from "@/contracts/friend-shelves";
import type { MediaSegment } from "../_catalog/segments";
import { featureEnabled } from "../_early-access/feature";
import { getFriendShelves } from "./friend-shelves";

const SHELVES: { kind: FriendShelfKind; id: string; titleKey: string }[] = [
  { kind: "watched", id: "friends_watched", titleKey: "watched" },
  { kind: "trending", id: "friends_trending", titleKey: "trending" },
  { kind: "rated", id: "friends_rated", titleKey: "rated" },
];

// Prateleiras de amigos no Descobrir (#723, ADR-005): assistidos, em alta e
// bem avaliados por quem a pessoa segue. Só com a funcionalidade
// `atividade-amigos` liberada; cada prateleira some sem dados e, sem nenhuma,
// aparece uma chamada discreta para seguir pessoas. Respeita o tipo escolhido
// na barra (séries ou filmes).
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
    return (
      <p className="text-sm text-muted-foreground">
        {t("followPrompt")}{" "}
        <Link href="/buscar?tipo=pessoas" className="underline">
          {t("followLink")}
        </Link>
      </p>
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
