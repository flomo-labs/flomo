"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DialogBody,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

export type ShareImageLabels = {
  title: string;
  preview: string;
  loading: string;
  share: string;
  download: string;
  retry: string;
  failed: string;
  shareFailed: string;
};

export type ShareImageToggle = {
  key: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

type Result = { file: File; url: string } | { error: string };

async function fetchImage(
  src: string,
  signal: AbortSignal,
  fileName: string,
  fallback: string,
): Promise<Result> {
  const response = await fetch(src, { signal, cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    return { error: body?.error?.message ?? fallback };
  }
  const file = new File([await response.blob()], fileName, {
    type: "image/png",
  });
  return { file, url: URL.createObjectURL(file) };
}

// Conteúdo da folha de compartilhar uma imagem gerada no servidor: prévia, as
// opções (`picker` e `toggles`) e o envio. Só monta com o diálogo aberto, então
// a imagem é pedida ao abrir.
export function ShareImage({
  src,
  fileName,
  labels,
  picker,
  toggles,
}: {
  // Endereço da imagem com as opções atuais.
  src: string;
  fileName: string;
  labels: ShareImageLabels;
  picker: ReactNode;
  toggles: ShareImageToggle[];
}) {
  const id = useId();
  // Uma entrada por combinação de opções: voltar a uma já vista não gera a
  // imagem de novo.
  const [results, setResults] = useState<Record<string, Result>>({});
  const objectUrls = useRef<string[]>([]);

  const result = results[src];
  const image = result && "file" in result ? result : null;
  const error = result && "error" in result ? result.error : null;

  useEffect(() => {
    if (result) return;
    const controller = new AbortController();
    const save = (next: Result) => {
      if (controller.signal.aborted) return;
      if ("url" in next) objectUrls.current.push(next.url);
      setResults((all) => ({ ...all, [src]: next }));
    };
    fetchImage(src, controller.signal, fileName, labels.failed).then(save, () =>
      save({ error: labels.failed }),
    );
    return () => controller.abort();
  }, [src, result, fileName, labels.failed]);

  useEffect(() => {
    const urls = objectUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  // Sem suporte a compartilhar arquivo (computador, navegador interno do
  // Instagram), sobra baixar.
  const canShare =
    image !== null &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [image.file] });

  // Sem `await` antes do `share`: o iOS só aceita logo após o toque, por isso
  // o arquivo já precisa estar pronto.
  function share(file: File) {
    navigator.share({ files: [file] }).catch((cause: unknown) => {
      // Fechar o menu do sistema não é erro.
      if (cause instanceof Error && cause.name === "AbortError") return;
      toast.error(labels.shareFailed);
    });
  }

  function download(url: string) {
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
  }

  function retry() {
    setResults((all) => {
      const next = { ...all };
      delete next[src];
      return next;
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{labels.title}</DialogTitle>
      </DialogHeader>
      <DialogBody>
        {picker ? <div className="flex justify-center">{picker}</div> : null}
        <div className="relative mx-auto flex aspect-[9/16] h-[clamp(12rem,calc(90dvh-25rem),42dvh)] items-center justify-center overflow-hidden rounded-poster bg-muted">
          {image ? (
            <Image
              src={image.url}
              alt={labels.preview}
              fill
              unoptimized
              className="object-contain"
            />
          ) : error ? (
            <div className="flex flex-col items-center gap-3 p-3 text-center">
              <p role="alert" className="text-muted-foreground">
                {error}
              </p>
              <Button type="button" variant="outline" onClick={retry}>
                {labels.retry}
              </Button>
            </div>
          ) : (
            <Spinner aria-label={labels.loading} />
          )}
        </div>
        <div className="flex flex-col gap-1">
          {toggles.map((toggle) => (
            <div
              key={toggle.key}
              className="flex min-h-touch items-center justify-between gap-3"
            >
              <Label htmlFor={`${id}-${toggle.key}`}>{toggle.label}</Label>
              <Switch
                id={`${id}-${toggle.key}`}
                checked={toggle.checked}
                onCheckedChange={toggle.onChange}
              />
            </div>
          ))}
        </div>
      </DialogBody>
      <DialogFooter>
        {canShare ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="rounded-full"
            onClick={() => download(image.url)}
          >
            {labels.download}
          </Button>
        ) : null}
        <Button
          type="button"
          size="lg"
          className="rounded-full"
          disabled={!image}
          onClick={() => {
            if (!image) return;
            if (canShare) share(image.file);
            else download(image.url);
          }}
        >
          {canShare ? labels.share : labels.download}
        </Button>
      </DialogFooter>
    </>
  );
}
