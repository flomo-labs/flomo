import { getTranslations } from "next-intl/server";
import { getWatchProviders } from "@/app/_catalog/gateway";
import { Poster } from "@/components/catalog/poster";
import type { WatchProviders as WatchProvidersData } from "@/domain/catalog/types";
import { Icon } from "@/components/icon";
import { Card } from "@/components/ui/card";
import { ListGroup } from "@/components/ui/list-group";
import { ListRow } from "@/components/ui/list-row";

const GROUPS = ["flatrate", "free", "rent", "buy"] as const;

// "Onde assistir no Brasil". Os dados são do JustWatch (via TMDB): o crédito
// e o link para a página do título no TMDB são obrigatórios.
export async function WatchProviders({ titleId }: { titleId: string }) {
  const t = await getTranslations("Watch");
  const result = await getWatchProviders(titleId);

  return (
    <section aria-labelledby="onde-assistir" className="flex flex-col gap-2">
      <h2
        id="onde-assistir"
        className="px-4 text-sm font-semibold text-muted-foreground"
      >
        {t("title")}
      </h2>
      {!result.ok ? (
        <Card className="text-muted-foreground">{t("unavailable")}</Card>
      ) : (
        <Offers providers={result.value} />
      )}
      {/* Link do TMDB e crédito do JustWatch numa linha só, no tom do texto
          de apoio: a seta diz que são links sem disputar com as ofertas. */}
      <p className="flex flex-wrap items-center gap-x-2 px-4 text-xs text-muted-foreground">
        {result.ok && result.value.link ? (
          <>
            <ExternalLink href={result.value.link}>{t("seeAll")}</ExternalLink>
            <span aria-hidden>·</span>
          </>
        ) : null}
        <ExternalLink href="https://www.justwatch.com/">
          {t("credit")} JustWatch
        </ExternalLink>
      </p>
    </section>
  );
}

function ExternalLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-0.5 rounded-sm py-1 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      {children}
      <Icon name="arrowUp" className="rotate-45" />
    </a>
  );
}

// Uma linha por serviço (#1217), com o logo, o nome e os tipos de oferta dele.
// Cada serviço aparece uma vez (#1166).
async function Offers({ providers }: { providers: WatchProvidersData }) {
  const t = await getTranslations("Watch");
  const groups = GROUPS.filter((group) => providers[group].length > 0);
  const services = new Map(
    groups.flatMap((group) => providers[group].map((p) => [p.id, p] as const)),
  );

  if (groups.length === 0) {
    return <Card className="text-muted-foreground">{t("none")}</Card>;
  }
  return (
    <ListGroup render={<ul />}>
      {[...services.values()].map((provider) => (
        <ListRow
          key={provider.id}
          render={<li />}
          interactive={false}
          titleClassName="whitespace-normal break-words"
          title={provider.name}
          description={groups
            .filter((group) =>
              providers[group].some((p) => p.id === provider.id),
            )
            .map((group) => t(group))
            .join(" · ")}
          trailing={
            <Poster
              path={provider.logoPath}
              size="w92"
              alt=""
              className="aspect-square w-9 rounded-field"
            />
          }
        />
      ))}
    </ListGroup>
  );
}
