import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { DISCOVER_GENRES } from "@/contracts/catalog";
import type { DiscoverHint } from "@/lib/discover-hint";

// Resumo dos filtros do aviso, no mesmo formato do aviso de lista vazia do
// Descobrir ("Filmes · Terror · 2020").
export async function discoverHintSummary(hint: DiscoverHint): Promise<string> {
  const t = await getTranslations("Discover");
  return [
    hint.media !== "tudo" ? t(`media.${hint.media}`) : null,
    ...hint.genres.map(
      (id) => DISCOVER_GENRES.find((g) => g.id === id)?.label ?? id,
    ),
    hint.yearBand ? t(`filters.yearBands.${hint.yearBand}`) : null,
    hint.year ? String(hint.year) : null,
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");
}

// Botão que abre o Descobrir já com os filtros lidos do texto da busca; usado
// no aviso e na lista vazia.
export async function DiscoverHintLink({ hint }: { hint: DiscoverHint }) {
  const t = await getTranslations("Search");
  return (
    <Button
      variant="outline"
      render={<Link href={hint.href} />}
      nativeButton={false}
    >
      {t("hintAction")}
    </Button>
  );
}
