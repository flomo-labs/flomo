import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Fragment, Suspense, type ReactNode } from "react";
import { ShelfSkeleton } from "@/components/catalog/shelf";
import { ShelfSection } from "@/components/catalog/shelf-section";
import { EmptyState } from "@/components/empty-state";
import type { DiscoverListId } from "@/contracts/discover-preferences";
import type { DiscoverState } from "@/lib/discover-url";
import { MEDIA_SEGMENTS, type MediaSegment } from "./segments";
import {
  FriendFollowPrompt,
  FriendShelfSection,
} from "../_activity/friend-shelves-section";
import { AlsoWatchedSection } from "./also-watched-section";
import { DiscoverCustomizeAction } from "./discover-customize-action";
import { getDiscoverView } from "./discover-view";
import { PopularSection } from "./popular-section";
import { RecommendationSection } from "./recommendation-section";
import { ShelfItems } from "./shelf-items";

// Prateleiras da tela Descobrir sem filtro, do tipo escolhido na barra de
// filtros (Tudo, Séries ou Filmes), na ordem e com as ocultas da preferência da
// pessoa (#113). "Nos cinemas" só tem filmes, então some com "Séries".
export async function DiscoverShelves({ state }: { state: DiscoverState }) {
  // Lê o catálogo a cada requisição: sem isto o Next tentaria montar as
  // prateleiras no build, sem banco, e as gravaria no HTML estático.
  await connection();
  const t = await getTranslations("Discover");
  // Tipos sem prateleira não chegam aqui (abrem a grade); o `tudo` é só
  // garantia.
  const media: MediaSegment =
    state.media === "series" || state.media === "filmes" ? state.media : "tudo";
  const mediaType = MEDIA_SEGMENTS[media];
  const labels = {
    expandLabel: t("shelf.expand"),
    collapseLabel: t("shelf.collapse"),
  };
  const shelf = { media, labels };
  const lists: Record<DiscoverListId, ReactNode> = {
    trending: (
      <ShelfSection id="trending" title={t("shelf.trending")} {...labels}>
        <Suspense fallback={<ShelfSkeleton />}>
          <ShelfItems input={{ kind: "trending", mediaType }} ranked />
        </Suspense>
      </ShelfSection>
    ),
    friends_watched: <FriendShelfSection kind="watched" {...shelf} />,
    now_playing:
      state.media !== "series" ? (
        <ShelfSection
          id="now_playing"
          title={t("shelf.now_playing")}
          {...labels}
        >
          <Suspense fallback={<ShelfSkeleton />}>
            <ShelfItems input={{ kind: "now_playing", mediaType }} />
          </Suspense>
        </ShelfSection>
      ) : null,
    friends_trending: <FriendShelfSection kind="trending" {...shelf} />,
    friends_rated: <FriendShelfSection kind="rated" {...shelf} />,
    because_you_watched: <RecommendationSection {...shelf} />,
    also_watched: <AlsoWatchedSection {...shelf} />,
    popular: <PopularSection {...shelf} />,
  };

  const { preferences, customizable } = await getDiscoverView();
  const shown = preferences.order.filter(
    (id) => !preferences.hidden.includes(id) && lists[id] !== null,
  );
  const allHidden = customizable?.every(
    (id) => preferences.hidden.includes(id) || lists[id] === null,
  );
  if (allHidden) {
    return (
      <EmptyState
        title={t("customize.allHidden")}
        action={<DiscoverCustomizeAction />}
      />
    );
  }
  // O convite para seguir entra onde estaria a primeira lista de amigos.
  const firstFriends = shown.find((id) => id.startsWith("friends_"));
  return (
    <div className="flex flex-col gap-10 md:gap-12">
      {shown.map((id) => (
        <Fragment key={id}>
          {id === firstFriends ? (
            <Suspense fallback={null}>
              <FriendFollowPrompt media={media} />
            </Suspense>
          ) : null}
          <Suspense fallback={null}>{lists[id]}</Suspense>
        </Fragment>
      ))}
    </div>
  );
}
