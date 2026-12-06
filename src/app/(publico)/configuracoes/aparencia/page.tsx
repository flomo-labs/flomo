import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SettingsSection } from "@/components/settings-section";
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
    </SettingsSection>
  );
}
