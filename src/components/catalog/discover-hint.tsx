import { getTranslations } from "next-intl/server";
import {
  DiscoverHintLink,
  discoverHintSummary,
} from "@/components/catalog/discover-hint-link";
import type { DiscoverHint as Hint } from "@/lib/discover-hint";
import { Card } from "@/components/ui/card";

// Aviso acima dos resultados da busca quando o texto parece filtros ("terror
// 2020"): oferece abrir o Descobrir com eles. Não troca a busca por título.
export async function DiscoverHint({ hint }: { hint: Hint }) {
  const t = await getTranslations("Search");
  return (
    <Card
      variant="raised"
      render={<aside />}
      aria-label={t("hintAria")}
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <p className="text-sm">
        {t("hintText", { filters: await discoverHintSummary(hint) })}
      </p>
      <DiscoverHintLink hint={hint} />
    </Card>
  );
}
