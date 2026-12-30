import { getTranslations } from "next-intl/server";
import { SectionHeader } from "@/components/section-header";
import { getWatchProviders } from "@/app/_catalog/gateway";
import { Poster } from "@/components/catalog/poster";
import type { WatchProviders as WatchProvidersData } from "@/domain/catalog/types";
import { textLinkVariants } from "@/components/text-link";

const GROUPS = ["flatrate", "free", "rent", "buy"] as const;

// "Onde assistir no Brasil". Os dados são do JustWatch (via TMDB): o crédito
// e o link para a página do título no TMDB são obrigatórios.
export async function WatchProviders({ titleId }: { titleId: string }) {
  const t = await getTranslations("Watch");
  const result = await getWatchProviders(titleId);

  return (
    <section className="flex flex-col gap-3" aria-labelledby="onde-assistir">
      <SectionHeader id="onde-assistir" title={t("title")} />
      {!result.ok ? (
        <p className="text-muted-foreground">{t("unavailable")}</p>
      ) : (
        <Offers providers={result.value} />
      )}
      <p className="text-xs text-muted-foreground">
        {t("credit")}{" "}
        <a
          href="https://www.justwatch.com/"
          target="_blank"
          rel="noopener noreferrer"
          className={textLinkVariants()}
        >
          JustWatch
        </a>
      </p>
    </section>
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

  return (
    <>
      {groups.length === 0 ? (
        <p className="text-muted-foreground">{t("none")}</p>
      ) : (
        <>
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
        </>
      )}
      {providers.link ? (
        <a
          href={providers.link}
          target="_blank"
          rel="noopener noreferrer"
          className="w-fit text-sm underline underline-offset-4"
        >
          {t("seeAll")}
        </a>
      ) : null}
    </>
  );
}
