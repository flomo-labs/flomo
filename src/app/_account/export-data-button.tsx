"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

const FALLBACK_ERROR = "Não foi possível exportar os dados. Tente de novo.";

// Baixa o arquivo de `/api/exportar` (#90). Pede por `fetch`, e não por um
// link direto, para mostrar o andamento e o motivo quando falha.
export function ExportDataButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/exportar");
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setError(body?.error?.message ?? FALLBACK_ERROR);
        return;
      }
      save(
        await response.blob(),
        /filename="([^"]+)"/.exec(
          response.headers.get("content-disposition") ?? "",
        )?.[1] ?? "flomo-dados.zip",
      );
    } catch {
      setError(FALLBACK_ERROR);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="secondary" disabled={pending} onClick={download}>
        {pending ? <Spinner /> : <Icon name="download" />}
        {pending ? "Preparando o arquivo…" : "Baixar meus dados"}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Adiado: alguns navegadores ainda estão lendo o endereço logo após o clique.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
