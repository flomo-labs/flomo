import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/app/_auth/session";
import { requireFeature } from "@/app/_early-access/feature";
import { ImportPanel } from "@/app/_import/import-panel";
import { loadImportJob } from "@/app/_import/job-query";
import {
  parseService,
  SERVICE_IDS,
  SOURCE_GUIDES,
  SOURCE_LABELS,
} from "@/components/import/import-sources";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { SettingsSection } from "@/components/settings-section";

// As ações desta tela gravam a importação depois da resposta (#580).
export const maxDuration = 300;

export function generateStaticParams() {
  return SERVICE_IDS.map((servico) => ({ servico }));
}

export async function generateMetadata({
  params,
}: PageProps<"/configuracoes/importar/[servico]">): Promise<Metadata> {
  const service = parseService((await params).servico);
  return {
    title: `${service ? SOURCE_LABELS[service] : "Importar"} · Configurações · Flomo`,
  };
}

// Importar de um serviço (#792). Serviço desconhecido não existe.
export default function ImportarServicoPage({
  params,
}: PageProps<"/configuracoes/importar/[servico]">) {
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
      <Servico params={params} />
    </Suspense>
  );
}

async function Servico({
  params,
}: Pick<PageProps<"/configuracoes/importar/[servico]">, "params">) {
  const service = parseService((await params).servico);
  if (!service) notFound();
  const user = await requireUser(`/configuracoes/importar/${service}`);
  await requireFeature("importacao");
  const job = await loadImportJob(user);
  return (
    <SettingsSection
      title={SOURCE_LABELS[service]}
      description={SOURCE_GUIDES[service].intro}
    >
      <ImportPanel
        key={service}
        service={service}
        initialJob={
          job?.status === "queued" && job.source === service ? job : null
        }
      />
    </SettingsSection>
  );
}
