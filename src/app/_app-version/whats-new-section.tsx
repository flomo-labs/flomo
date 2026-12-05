import { SettingsSection } from "@/components/settings-section";
import { WhatsNewDialog } from "@/components/whats-new/whats-new-dialog";
import { latestWhatsNew } from "@/content/whats-new";
import { currentAppVersion } from "./current-version";

// Ponto fixo para rever "O que há de novo" em Configurações (#230). Reabrir não
// grava nada: o registro de "última versão vista" só muda no diálogo automático.
// Sem novidades escritas até a versão atual, a seção não aparece.
export function WhatsNewSection() {
  const version = currentAppVersion();
  const entry = version ? latestWhatsNew(version) : undefined;
  if (!entry) return null;
  return (
    <SettingsSection
      title="Novidades da versão"
      description="Veja de novo o que mudou na última atualização."
      className="items-start"
    >
      <WhatsNewDialog entry={entry} triggerLabel="Ver novidades" />
    </SettingsSection>
  );
}
