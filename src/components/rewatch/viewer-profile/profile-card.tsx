import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ViewerProfileId } from "@/domain/recap/profile";
import { RewatchCard } from "../blocks/rewatch-card";
import type { RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { Insignia } from "./insignia";

// Bloco do perfil na página do Rewatch, com o caminho para a tela dele.
export function ProfileCard({
  text: { t },
  year,
  id,
}: {
  text: RewatchText;
  year: number;
  id: ViewerProfileId;
}) {
  return (
    <RewatchCard label={t("profile.label", { year })}>
      <div className="flex items-center gap-4">
        <Insignia id={id} className="size-18" />
        <div className="@container flex min-w-0 flex-1 flex-col gap-1">
          <RewatchDisplay size="sm">
            {t("profile.name", { name: t(`profile.list.${id}.name`) })}
          </RewatchDisplay>
          <p className="text-sm text-rewatch-soft">
            {t(`profile.list.${id}.phrase`)}
          </p>
        </div>
      </div>
      <Button
        variant="secondary"
        size="lg"
        className="self-start"
        render={<Link href="/rewatch/perfil" />}
        nativeButton={false}
      >
        {t("profile.open")}
      </Button>
    </RewatchCard>
  );
}
