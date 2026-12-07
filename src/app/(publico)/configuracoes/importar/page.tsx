import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/app/_auth/session";
import { requireFeature } from "@/app/_early-access/feature";
import { listImportBatches } from "@/app/_import/actions";
import { ImportBatchHistory } from "@/app/_import/import-batch-history";
import { ImportPanel } from "@/app/_import/import-panel";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { SettingsSection } from "@/components/settings-section";

export const metadata: Metadata = {
  title: "Importar · Configurações · Flomo",
};

// Importar histórico de outro serviço (#224). Funcionalidade em acesso
// antecipado (`importacao`): sem liberação, a rota não existe.
export default function ImportarPage() {
  return (
    <Suspense
      fallback={
        <SettingsSection title="Importar histórico">
          <LoadingRegion>
            <FormSkeleton fields={2} />
          </LoadingRegion>
        </SettingsSection>
      }
    >
      <Importar />
    </Suspense>
  );
}

async function Importar() {
  await requireUser("/configuracoes/importar");
  await requireFeature("importacao");
  const history = await listImportBatches();
  return (
    <>
      <SettingsSection
        title="Importar histórico"
        description="Traga o que você já assistiu no TV Time, no Letterboxd ou no Suite TV. Vale só para a sua conta."
      >
        <ImportPanel />
      </SettingsSection>
      <SettingsSection
        title="Importações anteriores"
        description="Desfazer remove só o que aquela importação adicionou."
      >
        <ImportBatchHistory batches={history.ok ? history.value : []} />
      </SettingsSection>
    </>
  );
}
