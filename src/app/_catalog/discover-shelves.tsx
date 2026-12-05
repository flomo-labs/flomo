import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ShelfSkeleton } from "@/components/catalog/shelf";
import { SectionHeader } from "@/components/section-header";
import type { DiscoverState } from "@/lib/discover-url";
import { MEDIA_SEGMENTS, type MediaSegment } from "./segments";
import { ShelfItems } from "./shelf-items";

// Prateleiras da tela Descobrir sem filtro: em alta e nos cinemas, do tipo
// escolhido na barra de filtros (Tudo, Séries ou Filmes). "Nos cinemas" só tem
// filmes, então some com "Séries".
export async function DiscoverShelves({ state }: { state: DiscoverState }) {
  // Lê o catálogo a cada requisição: sem isto o Next tentaria montar as
  // prateleiras no build, sem banco, e as gravaria no HTML estático.
  await connection();
  const t = await getTranslations("Discover");
  // Novelas e Animes não chegam aqui (abrem a grade); o `tudo` é só garantia.
  const media: MediaSegment =
    state.media === "novelas" || state.media === "animes"
      ? "tudo"
      : state.media;
  const mediaType = MEDIA_SEGMENTS[media];
  return (
    <div className="flex flex-col gap-10 md:gap-12">
      <section className="flex flex-col gap-3" aria-labelledby="trending">
        <SectionHeader id="trending" size="lg" title={t("shelf.trending")} />
        <Suspense fallback={<ShelfSkeleton />}>
          <ShelfItems input={{ kind: "trending", mediaType }} ranked />
        </Suspense>
      </section>
      {state.media !== "series" ? (
        <section className="flex flex-col gap-3" aria-labelledby="now_playing">
          <SectionHeader
            id="now_playing"
            size="lg"
            title={t("shelf.now_playing")}
          />
          <Suspense fallback={<ShelfSkeleton />}>
            <ShelfItems input={{ kind: "now_playing", mediaType }} />
          </Suspense>
        </section>
      ) : null}
    </div>
  );
}
