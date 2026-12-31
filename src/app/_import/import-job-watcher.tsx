"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { pollWhileVisible } from "@/lib/import/poll";
import { syncImportViews } from "./actions";
import { getImportJob } from "./queue-actions";

// Acompanha, na lista de serviços, o envio que está na fila: quando termina,
// atualiza a situação e o histórico. A tela do serviço tem o progresso.
export function ImportJobWatcher({ batchId }: { batchId: string }) {
  const router = useRouter();
  useEffect(() => {
    let active = true;
    const stop = pollWhileVisible(async () => {
      const r = await getImportJob().catch(() => null);
      if (!active) return false;
      const job = r?.ok ? r.value : null;
      if (!r?.ok || (job?.batchId === batchId && job.status === "queued")) {
        return true;
      }
      await syncImportViews().catch(() => {});
      router.refresh();
      return false;
    });
    return () => {
      active = false;
      stop();
    };
  }, [batchId, router]);
  return null;
}
