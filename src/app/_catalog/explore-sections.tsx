import { Suspense } from "react";
import { AlsoWatchedSection } from "./also-watched-section";
import { PopularSection } from "./popular-section";
import { exploreEnabled } from "./popular-titles";
import { RecommendationSection } from "./recommendation-section";
import type { MediaSegment } from "./segments";

// Listas do Explorar (#1201), atrás da chave `explorar` do acesso antecipado.
export async function ExploreSections(props: {
  media: MediaSegment;
  labels: { expandLabel: string; collapseLabel: string };
}) {
  if (!(await exploreEnabled())) return null;
  return (
    <>
      <Suspense fallback={null}>
        <RecommendationSection {...props} />
      </Suspense>
      <Suspense fallback={null}>
        <AlsoWatchedSection {...props} />
      </Suspense>
      <Suspense fallback={null}>
        <PopularSection {...props} />
      </Suspense>
    </>
  );
}
