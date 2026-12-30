import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/app/_auth/session";
import { requireFeature } from "@/app/_early-access/feature";
import { listImportBatches } from "@/app/_import/actions";
import { ImportBatchHistory } from "@/app/_import/import-batch-history";
import { ImportPanel } from "@/app/_import/import-panel";
import { loadImportJob } from "@/app/_import/job-query";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { SettingsSection } from "@/components/settings-section";

export const metadata: Metadata = {
  title: "Importar · Configurações · Flomo",
};

// As ações desta tela gravam a importação depois da resposta (#580).
export const maxDuration = 300;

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
  const user = await requireUser("/configuracoes/importar");
  await requireFeature("importacao");
  const history = await listImportBatches();
  const job = await loadImportJob(user);
  return (
    <>
      <SettingsSection
        title="Importar histórico"
        description="Traga o que você já assistiu no TV Time, no Letterboxd ou no Suite TV. Vale só para a sua conta."
      >
        <ImportPanel initialJob={job?.status === "queued" ? job : null} />
      </SettingsSection>
      <SettingsSection
        title="Importações anteriores"
        description="Desfazer remove só o que aquela importação adicionou e vale por 90 dias."
      >
        <ImportBatchHistory batches={history.ok ? history.value : []} />
      </SettingsSection>
    </>
  );
}
