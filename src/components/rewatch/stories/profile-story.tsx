import type { Reaction } from "@/contracts/reaction";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { Poster } from "@/components/catalog/poster";
import type { RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { cardFacts } from "../viewer-profile/card-facts";
import { Insignia } from "../viewer-profile/insignia";
import { storyPosters } from "./select-stories";

const POSTERS = 3;

// Frente do cartão do perfil (300 por 424 pontos do quadro). A cena gira o
// cartão e pinta a película por cima.
export function ProfileStory({
  text,
  recap,
  profile,
  names,
}: {
  text: RewatchText;
  recap: YearRecap;
  profile: NonNullable<YearRecap["profile"]>;
  names: Record<Reaction, string>;
}) {
  const { t } = text;
  const facts = cardFacts(recap, text, names);
  return (
    <div className="rewatch-box">
      <div
        data-floor=""
        data-rewatch-tone="ink"
        className="rewatch-card absolute top-0 left-0 isolate flex h-106 w-75 origin-top-left flex-col gap-3 overflow-hidden p-5 text-rewatch-foreground"
      >
        <div className="flex items-center gap-4">
          <span data-insignia="">
            <Insignia id={profile.id} size="xl" className="size-23" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-rewatch-note font-semibold">
              {t("stories.card.brand", { year: recap.year })}
            </p>
            <p className="text-rewatch-note text-rewatch-soft">
              {t("stories.card.site")}
            </p>
          </div>
        </div>
        <div className="@container flex flex-col gap-1">
          <span data-foil="" className="rewatch-foil">
            <RewatchDisplay as="span" size="sm">
              {t("profile.name", {
                name: t(`profile.list.${profile.id}.name`),
              })}
            </RewatchDisplay>
          </span>
          <p className="text-rewatch-body font-semibold">
            {t(`profile.list.${profile.id}.phrase`)}
          </p>
        </div>
        <div className="flex gap-1">
          {storyPosters(recap)
            .slice(0, POSTERS)
            .map((path, i) => (
              <Poster key={i} path={path} size="w185" alt="" className="w-21" />
            ))}
        </div>
        <dl className="mt-auto grid grid-cols-2 gap-x-3 gap-y-2">
          {facts.map((fact) => (
            <div key={fact.label} className="min-w-0">
              <dt className="text-rewatch-note text-rewatch-soft">
                {fact.label}
              </dt>
              <dd className="truncate text-rewatch-body font-bold">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
