"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ImportDropzone } from "@/components/import/import-dropzone";
import { ImportPreview } from "@/components/import/import-preview";
import { ImportProgress } from "@/components/import/import-progress";
import { ImportSourcePicker } from "@/components/import/import-source-picker";
import {
  FORMAT_LABELS,
  SOURCE_LABELS,
} from "@/components/import/import-sources";
import { Button } from "@/components/ui/button";
import type { ImportEntry } from "@/contracts/import";
import {
  detectImport,
  ImportDetectError,
  type DetectedImport,
  type ImportSourceId,
} from "@/lib/import/detect";
import {
  ImportFileTooLargeError,
  readImportFiles,
} from "@/lib/import/read-files";
import {
  applyAll,
  enqueueAll,
  ImportRunError,
  matchAll,
  previewAll,
  type ApplyOutcome,
  type ImportApi,
  type Preview,
  type Progress,
  type QueueApi,
} from "@/lib/import/runner";
import type { ImportJobView } from "@/lib/import/job-view";
import {
  applyImportBatch,
  finishImportBatch,
  matchImportBatch,
  previewImportBatch,
  syncImportViews,
} from "./actions";
import { ImportPendingList } from "./import-pending-list";
import {
  addImportQueueChunk,
  cancelImportQueue,
  getImportJob,
  sealImportQueue,
  startImportQueue,
} from "./queue-actions";

// Chamadas ao servidor tipadas como o runner espera (o resultado das ações é o
// mesmo, só com os códigos de erro como texto).
const api: ImportApi = {
  match: (items) => matchImportBatch(items) as ReturnType<ImportApi["match"]>,
  preview: (entries) =>
    previewImportBatch({ entries }) as ReturnType<ImportApi["preview"]>,
  apply: (input) => applyImportBatch(input) as ReturnType<ImportApi["apply"]>,
  finish: (batchId) =>
    finishImportBatch({ batchId }) as ReturnType<ImportApi["finish"]>,
};

const queue: QueueApi = {
  start: (input) => startImportQueue(input) as ReturnType<QueueApi["start"]>,
  chunk: (input) => addImportQueueChunk(input) as ReturnType<QueueApi["chunk"]>,
  seal: (batchId) =>
    sealImportQueue({ batchId }) as ReturnType<QueueApi["seal"]>,
  cancel: (batchId) =>
    cancelImportQueue({ batchId }) as ReturnType<QueueApi["cancel"]>,
};

// Intervalo entre as consultas do andamento no servidor.
const POLL_MS = 5_000;

type Stage =
  | { name: "choose" }
  | { name: "reading" }
  | { name: "working"; progress: Progress }
  | {
      name: "preview";
      detected: DetectedImport;
      entries: ImportEntry[];
      preview: Preview;
    }
  | { name: "applying"; progress: Progress }
  | { name: "queued"; job: ImportJobView }
  | { name: "done"; outcome: ApplyOutcome };

const PHASE_LABEL = {
  matching: "Procurando os títulos no catálogo",
  previewing: "Conferindo o que já existe",
  applying: "Importando",
  uploading: "Enviando os itens",
} as const;

const PHASE_NOTE = {
  matching:
    "Mantenha esta tela aberta até a prévia aparecer. Nada é gravado antes de você confirmar.",
  previewing:
    "Mantenha esta tela aberta até a prévia aparecer. Nada é gravado antes de você confirmar.",
  uploading:
    "Mantenha esta tela aberta até o envio terminar. São só alguns segundos.",
  applying:
    "Mantenha esta tela aberta até terminar. Se você sair, o envio para. O que já foi gravado fica salvo e dá para desfazer em Importações anteriores.",
} as const;

const isAborted = (e: unknown) =>
  e instanceof ImportRunError && e.code === "ABORTED";

function errorText(error: unknown): string {
  if (error instanceof ImportDetectError) {
    if (error.kind === "unknown_format") {
      return "Não reconhecemos esse arquivo. Confira os formatos aceitos acima e escolha de novo.";
    }
    if (error.kind === "empty") {
      return "O arquivo não tem séries nem filmes para importar.";
    }
    return "O arquivo parece estar corrompido ou incompleto. Tente exportar de novo.";
  }
  if (error instanceof ImportFileTooLargeError) {
    return "Esse arquivo é grande demais para abrir aqui. Escolha só os arquivos de séries e filmes.";
  }
  if (error instanceof ImportRunError) {
    if (error.code === "IMPORT_IN_PROGRESS" || error.code === "DAILY_LIMIT") {
      return error.message;
    }
  }
  if (error instanceof Error) {
    if (
      "code" in error &&
      (error as { code: string }).code === "FEATURE_DISABLED"
    ) {
      return "A importação ainda não está liberada para a sua conta.";
    }
    if (
      "code" in error &&
      (error as { code: string }).code === "UNAUTHENTICATED"
    ) {
      return "Sua sessão expirou. Entre de novo.";
    }
    if (
      "code" in error &&
      (error as { code: string }).code === "CATALOG_UNAVAILABLE"
    ) {
      return "O catálogo está indisponível agora. Tente de novo em instantes.";
    }
  }
  return "Não foi possível importar. Nada foi perdido: tente de novo.";
}

// Fluxo de importar (#224): origem, arquivo (lido no navegador), prévia só com
// contagens, gravação em lotes e resultado com a fila de pendências.
// Confirmado, o servidor grava em segundo plano (#580) e a tela só acompanha.
export function ImportPanel({
  initialJob,
}: {
  // Envio que ainda estava na fila quando a tela abriu.
  initialJob: ImportJobView | null;
}) {
  const router = useRouter();
  const [source, setSource] = useState<ImportSourceId>(
    (initialJob?.source as ImportSourceId | undefined) ?? "tvtime",
  );
  const [stage, setStage] = useState<Stage>(
    initialJob ? { name: "queued", job: initialJob } : { name: "choose" },
  );
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const hooks = (kind: "working" | "applying") => ({
    signal: abort.current?.signal,
    onProgress: (progress: Progress) =>
      setStage(
        kind === "working"
          ? { name: "working", progress }
          : { name: "applying", progress },
      ),
  });

  const queuedId = stage.name === "queued" ? stage.job.batchId : null;
  useEffect(() => {
    if (!queuedId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      const r = await getImportJob().catch(() => null);
      if (!active) return;
      const job = r?.ok ? r.value : null;
      if (job?.batchId === queuedId && job.status === "done") {
        setStage({
          name: "done",
          outcome: { ...job.counts, batchId: job.batchId },
        });
      } else if (job?.batchId === queuedId && job.status === "failed") {
        setError(
          job.errorCode === "BATCH_UNDONE"
            ? null
            : "A importação parou antes do fim. O que já foi gravado aparece em Importações anteriores, onde dá para desfazer. Envie o arquivo de novo para completar.",
        );
        setStage({ name: "choose" });
      } else {
        if (job?.batchId === queuedId) setStage({ name: "queued", job });
        timer = setTimeout(() => void poll(), POLL_MS);
        return;
      }
      void syncImportViews()
        .catch(() => {})
        .then(() => router.refresh());
    }
    timer = setTimeout(() => void poll(), POLL_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [queuedId, router]);

  async function start(files: File[]) {
    setError(null);
    abort.current = new AbortController();
    try {
      setStage({ name: "reading" });
      const texts = await readImportFiles(files);
      const detected = detectImport(texts, new Date());
      const entries = await matchAll(detected.items, api, hooks("working"));
      const preview = await previewAll(entries, api, hooks("working"));
      if (abort.current?.signal.aborted) return;
      setSource(detected.source);
      setStage({ name: "preview", detected, entries, preview });
    } catch (e) {
      // Cancelar já voltou para a escolha do arquivo: sem erro nem troca de tela.
      if (isAborted(e)) return;
      setError(errorText(e));
      setStage({ name: "choose" });
    }
  }

  async function confirm(s: Extract<Stage, { name: "preview" }>) {
    setError(null);
    abort.current = new AbortController();
    const meta = {
      source: s.detected.source,
      fileFormat: s.detected.format,
    };
    try {
      try {
        const batchId = await enqueueAll(
          s.entries,
          meta,
          queue,
          hooks("applying"),
        );
        if (abort.current?.signal.aborted) return;
        setStage({
          name: "queued",
          job: {
            batchId,
            status: "queued",
            total: s.entries.length,
            done: 0,
            errorCode: null,
            source: meta.source,
            counts: { imported: 0, merged: 0, ignored: 0, unmatched: 0 },
          },
        });
        // O lote já aparece em "Importações anteriores".
        void syncImportViews()
          .catch(() => {})
          .then(() => router.refresh());
        return;
      } catch (e) {
        // Sem a fila (deploy antes da migration), grava com a tela aberta.
        if (!(e instanceof ImportRunError && e.code === "QUEUE_UNAVAILABLE")) {
          throw e;
        }
      }
      const outcome = await applyAll(s.entries, meta, api, hooks("applying"));
      if (abort.current?.signal.aborted) return;
      setStage({ name: "done", outcome });
    } catch (e) {
      // O lote parcial fica no histórico (e dá para desfazer), cancelado ou não.
      void syncImportViews().catch(() => {});
      if (isAborted(e)) return;
      setError(errorText(e));
      setStage({ name: "choose" });
    }
  }

  function reset() {
    abort.current?.abort();
    setError(null);
    setStage({ name: "choose" });
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {stage.name === "choose" ? (
        <>
          <ImportSourcePicker value={source} onChange={setSource} />
          <p className="text-xs text-muted-foreground">
            Privacidade: o arquivo é lido aqui no seu navegador e descartado. Só
            séries, filmes, datas e notas seguem para o Flomo. Senhas, endereço
            IP, perfil, comentários e dados de outras pessoas são ignorados.
          </p>
          <ImportDropzone onFiles={(files) => void start(files)} />
        </>
      ) : null}

      {stage.name === "reading" ? (
        <p role="status" className="text-sm text-muted-foreground">
          Lendo o arquivo...
        </p>
      ) : null}

      {stage.name === "working" || stage.name === "applying" ? (
        <div className="flex flex-col gap-3">
          <ImportProgress
            label={PHASE_LABEL[stage.progress.phase]}
            done={stage.progress.done}
            total={stage.progress.total}
            waiting={stage.progress.waiting}
            note={PHASE_NOTE[stage.progress.phase]}
          />
          <Button variant="outline" size="sm" className="w-fit" onClick={reset}>
            Cancelar
          </Button>
        </div>
      ) : null}

      {stage.name === "preview" ? (
        <ImportPreview
          preview={stage.preview}
          formatLabel={FORMAT_LABELS[stage.detected.format]}
          actions={
            <>
              <Button
                disabled={
                  stage.preview.imported +
                    stage.preview.unmatched +
                    stage.preview.conflicts.rewatchesAdded ===
                  0
                }
                onClick={() => void confirm(stage)}
              >
                Importar
              </Button>
              <Button variant="outline" onClick={reset}>
                Cancelar
              </Button>
            </>
          }
        />
      ) : null}

      {stage.name === "queued" ? (
        <ImportProgress
          label={PHASE_LABEL.applying}
          done={stage.job.done}
          total={stage.job.total}
          note="Pode sair desta tela ou fechar o Flomo: a importação continua e um aviso aparece nas notificações quando terminar. Para interromper, desfaça a importação em Importações anteriores."
        />
      ) : null}

      {stage.name === "done" ? (
        <div className="flex flex-col gap-4">
          <div role="status" className="flex flex-col gap-1">
            <p className="font-semibold">Importação concluída</p>
            <p className="text-sm text-muted-foreground">
              {stage.outcome.imported} importados · {stage.outcome.merged} já
              existiam · {stage.outcome.ignored} ignorados ·{" "}
              {stage.outcome.unmatched} para revisar ({SOURCE_LABELS[source]}).
            </p>
          </div>
          {stage.outcome.unmatched > 0 ? (
            <div className="flex flex-col gap-2">
              <h3 className="font-medium">Revise o que não achamos</h3>
              <ImportPendingList batchId={stage.outcome.batchId} />
            </div>
          ) : null}
          <Button variant="outline" className="w-fit" onClick={reset}>
            Importar outro arquivo
          </Button>
        </div>
      ) : null}
    </div>
  );
}
