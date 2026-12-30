import { getTranslations } from "next-intl/server";
import { SectionHeader } from "@/components/section-header";
import { getWatchProviders } from "@/app/_catalog/gateway";
import { Poster } from "@/components/catalog/poster";
import type { WatchProviders as WatchProvidersData } from "@/domain/catalog/types";
import { Icon } from "@/components/icon";
import { Card } from "@/components/ui/card";

const GROUPS = ["flatrate", "free", "rent", "buy"] as const;

// "Onde assistir no Brasil". Os dados são do JustWatch (via TMDB): o crédito
// e o link para a página do título no TMDB são obrigatórios.
export async function WatchProviders({ titleId }: { titleId: string }) {
  const t = await getTranslations("Watch");
  const result = await getWatchProviders(titleId);

  return (
    <Card
      render={<section aria-labelledby="onde-assistir" />}
      padding="lg"
      className="flex flex-col gap-3"
    >
      <SectionHeader id="onde-assistir" title={t("title")} />
      {!result.ok ? (
        <p className="text-muted-foreground">{t("unavailable")}</p>
      ) : (
        <Offers providers={result.value} />
      )}
      {/* Link do TMDB e crédito do JustWatch numa linha só, no tom do texto
          de apoio: a seta diz que são links sem disputar com as ofertas. */}
      <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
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
    </Card>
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

// Compacto (#1166): cada serviço aparece uma vez no desenho dos logos, e uma
// linha por tipo de oferta diz quais são.
async function Offers({ providers }: { providers: WatchProvidersData }) {
  const t = await getTranslations("Watch");
  const groups = GROUPS.filter((group) => providers[group].length > 0);
  const logos = new Map(
    groups.flatMap((group) => providers[group].map((p) => [p.id, p] as const)),
  );

  if (groups.length === 0) {
    return <p className="text-muted-foreground">{t("none")}</p>;
  }
  return (
    // Logos numa linha e nomes embaixo: com muitos serviços, uma coluna de
    // nomes ao lado não cabe.
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-2" aria-hidden>
        {[...logos.values()].map((provider) => (
          <li key={provider.id} title={provider.name}>
            <Poster
              path={provider.logoPath}
              size="w92"
              alt=""
              className="aspect-square w-10 rounded-field"
            />
          </li>
        ))}
      </ul>
      <dl className="flex flex-col gap-1 text-sm">
        {groups.map((group) => (
          <div key={group} className="flex flex-wrap gap-x-2">
            <dt className="text-muted-foreground">{t(group)}</dt>
            <dd className="min-w-0 break-words">
              {providers[group].map((p) => p.name).join(", ")}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
