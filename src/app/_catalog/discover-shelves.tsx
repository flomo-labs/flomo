import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ShelfSkeleton } from "@/components/catalog/shelf";
import { ShelfSection } from "@/components/catalog/shelf-section";
import type { DiscoverState } from "@/lib/discover-url";
import { MEDIA_SEGMENTS, type MediaSegment } from "./segments";
import { FriendShelvesSection } from "../_activity/friend-shelves-section";
import { AlsoWatchedSection } from "./also-watched-section";
import { PopularSection } from "./popular-section";
import { RecommendationSection } from "./recommendation-section";
import { ShelfItems } from "./shelf-items";

// Prateleiras da tela Descobrir sem filtro: amigos, as do Explorar, em alta e nos cinemas, do tipo escolhido na barra de
// filtros (Tudo, Séries ou Filmes). "Nos cinemas" só tem filmes, então some com
// "Séries".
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
  return (
    <div className="flex flex-col gap-10 md:gap-12">
      <Suspense fallback={null}>
        <FriendShelvesSection media={media} labels={labels} />
      </Suspense>
      <Suspense fallback={null}>
        <RecommendationSection media={media} labels={labels} />
      </Suspense>
      <Suspense fallback={null}>
        <AlsoWatchedSection media={media} labels={labels} />
      </Suspense>
      <Suspense fallback={null}>
        <PopularSection media={media} labels={labels} />
      </Suspense>
      <ShelfSection id="trending" title={t("shelf.trending")} {...labels}>
        <Suspense fallback={<ShelfSkeleton />}>
          <ShelfItems input={{ kind: "trending", mediaType }} ranked />
        </Suspense>
      </ShelfSection>
      {state.media !== "series" ? (
        <ShelfSection
          id="now_playing"
          title={t("shelf.now_playing")}
          {...labels}
        >
          <Suspense fallback={<ShelfSkeleton />}>
            <ShelfItems input={{ kind: "now_playing", mediaType }} />
          </Suspense>
        </ShelfSection>
      ) : null}
    </div>
  );
}
