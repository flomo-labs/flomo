import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SettingsSection } from "@/components/settings-section";
import { ContrastControl } from "@/components/theme/contrast-control";
import { NavGlassControl } from "@/components/theme/nav-glass-control";
import { ThemeControl } from "@/components/theme/theme-control";

export const metadata: Metadata = {
  title: "Aparência · Configurações · Flomo",
};

// Tema do aparelho: não depende da conta, então não pede login além do que
// o layout de Configurações já pede.
export default async function AparenciaPage() {
  const t = await getTranslations("aparencia");
  return (
    <SettingsSection
      title={t("sectionTitle")}
      description={t("sectionDescription")}
    >
      <div>
        <ThemeControl
          ariaLabel={t("ariaLabel")}
          labels={{ auto: t("auto"), light: t("light"), dark: t("dark") }}
        />
      </div>
      <ContrastControl label={t("contrastTitle")} hint={t("contrastHint")} />
      <div className="mt-6 space-y-2">
        <h3 className="text-sm font-medium">{t("glassTitle")}</h3>
        <p className="text-sm text-muted-foreground">{t("glassDescription")}</p>
        <NavGlassControl
          ariaLabel={t("glassTitle")}
          labels={{ off: t("glassOff"), on: t("glassOn") }}
        />
      </div>
    </SettingsSection>
  );
}
