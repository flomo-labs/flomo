import { cardVariants } from "@/components/ui/card";
import { VIEWER_PROFILES, type ViewerProfileId } from "@/domain/recap/profile";
import { cn } from "@/lib/utils";
import type { RewatchText } from "../format";
import { Insignia } from "./insignia";

// Os dez perfis de espectador, com o critério de cada um. O da pessoa vem no
// tom ameixa, em que o metal da insígnia se destaca, e com a etiqueta.
export function ProfileList({
  text: { t },
  own,
}: {
  text: RewatchText;
  own: ViewerProfileId | null;
}) {
  return (
    <ul className="flex flex-col gap-2.5">
      {VIEWER_PROFILES.map(({ id }) => (
        <li
          key={id}
          data-rewatch-tone={id === own ? "plum" : "surface"}
          className={cn(
            cardVariants({ padding: "lg" }),
            "flex items-center gap-4 bg-rewatch text-rewatch-foreground",
          )}
        >
          <Insignia id={id} className="size-16" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-extrabold">
                {t("profile.name", { name: t(`profile.list.${id}.name`) })}
              </h2>
              {id === own ? (
                <span className="shrink-0 text-xs font-bold">
                  {t("profile.yours")}
                </span>
              ) : null}
            </div>
            <p className="text-sm font-medium">
              {t(`profile.list.${id}.phrase`)}
            </p>
            <p className="text-sm text-rewatch-soft">
              {t(`profile.list.${id}.criteria`)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
