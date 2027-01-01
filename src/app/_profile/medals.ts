import { getTranslations } from "next-intl/server";
import { insigniaUrl } from "@/components/rewatch/viewer-profile/insignia";
import type { Medal } from "@/domain/profile/medals";

export type ShownMedal = {
  id: string;
  // A miniatura não tem o ano e tem menos peças. A original é a da tela de
  // medalhas.
  thumb: string;
  image: string;
  name: string;
  kind: string;
  about: string;
};

// Imagens e textos das medalhas, na fileira do perfil e na tela de medalhas.
export async function shownMedals(
  medals: readonly Medal[],
): Promise<ShownMedal[]> {
  const t = await getTranslations("Profile");
  const tw = await getTranslations("Rewatch");
  return medals.map((medal) => {
    const year = String(medal.year);
    if (medal.kind === "edition") {
      return {
        id: `edition-${year}`,
        thumb: `/medalhas/rewatch-${year}-192.webp`,
        image: `/medalhas/rewatch-${year}-768.webp`,
        name: t("medalName", { year }),
        kind: t("medalKind"),
        about: t("medalAbout"),
      };
    }
    return {
      id: `team-${year}`,
      thumb: insigniaUrl(medal.team, "sm"),
      image: insigniaUrl(medal.team, "xl"),
      name: tw("profile.name", { name: tw(`profile.list.${medal.team}.name`) }),
      kind: t("medalTeam", { year }),
      about: tw(`profile.list.${medal.team}.phrase`),
    };
  });
}
