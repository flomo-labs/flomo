"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/icon";
import { cardVariants } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Envio do arquivo (#224): um campo de arquivo de verdade (teclado e leitor de
// tela funcionam) que também aceita arrastar e soltar. O arquivo é lido no
// navegador; nada é enviado antes da prévia.
export function ImportDropzone({
  onFiles,
  disabled = false,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [over, setOver] = useState(false);
  return (
    <label
      htmlFor={id}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        if (!disabled) onFiles([...event.dataTransfer.files]);
      }}
      className={cn(
        cardVariants({ variant: over ? "selected" : "dashed", padding: "lg" }),
        "flex cursor-pointer flex-col items-center gap-2 text-center text-sm focus-within:ring-3 focus-within:ring-ring/50",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      <Icon name="create" className="size-6 text-muted-foreground" />
      <span className="font-medium">Escolher arquivo</span>
      <span className="text-muted-foreground">
        .zip, .csv, .json ou .ndjson. Também dá para arrastar para cá.
      </span>
      <input
        id={id}
        type="file"
        multiple
        accept=".zip,.csv,.json,.ndjson,application/zip,text/csv,application/json"
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />
    </label>
  );
}
