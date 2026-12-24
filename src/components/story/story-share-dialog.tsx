"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { STORY_MODELS, type StoryModel } from "@/contracts/story";

export type StoryShareLabels = {
  title: string;
  model: string;
  holofote: string;
  telaCheia: string;
  showRating: string;
  showDate: string;
  preview: string;
  loading: string;
  share: string;
  download: string;
  retry: string;
  failed: string;
  shareFailed: string;
};

export type StoryTarget = { titleId: string } | { episodeId: string };

type Props = {
  target: StoryTarget;
  // Sem nota, o interruptor dela não teria efeito e não aparece.
  hasRating: boolean;
  labels: StoryShareLabels;
};

const FILE_NAME = "flomo-story.png";

// Folha de "Compartilhar story" (#957): prévia da imagem gerada pelo servidor
// (#956), escolha do modelo e do que esconder, e o envio. O conteúdo só monta
// com a folha aberta, então a imagem é pedida ao abrir.
export function StoryShareDialog({
  open,
  onOpenChange,
  ...props
}: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <StoryShare {...props} />
      </DialogContent>
    </Dialog>
  );
}

type Result = { file: File; url: string } | { error: string };

function storyUrl(
  target: StoryTarget,
  model: StoryModel,
  showRating: boolean,
  showDate: boolean,
): string {
  const params = new URLSearchParams(
    "titleId" in target
      ? { titulo: target.titleId }
      : { episodio: target.episodeId },
  );
  params.set("modelo", model);
  if (!showRating) params.set("nota", "0");
  if (!showDate) params.set("data", "0");
  return `/api/story?${params}`;
}

async function fetchStory(
  src: string,
  signal: AbortSignal,
  fallback: string,
): Promise<Result> {
  const response = await fetch(src, { signal, cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    return { error: body?.error?.message ?? fallback };
  }
  const file = new File([await response.blob()], FILE_NAME, {
    type: "image/png",
  });
  return { file, url: URL.createObjectURL(file) };
}

function StoryShare({ target, hasRating, labels }: Props) {
  const id = useId();
  const [model, setModel] = useState<StoryModel>("holofote");
  const [showRating, setShowRating] = useState(true);
  const [showDate, setShowDate] = useState(true);
  // Uma entrada por combinação de opções: voltar a uma já vista não gera a
  // imagem de novo.
  const [results, setResults] = useState<Record<string, Result>>({});
  const objectUrls = useRef<string[]>([]);

  const src = storyUrl(target, model, showRating, showDate);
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
    fetchStory(src, controller.signal, labels.failed).then(save, () =>
      save({ error: labels.failed }),
    );
    return () => controller.abort();
  }, [src, result, labels.failed]);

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
    link.download = FILE_NAME;
    link.click();
  }

  function retry() {
    setResults((all) => {
      const next = { ...all };
      delete next[src];
      return next;
    });
  }

  const modelLabels: Record<StoryModel, string> = {
    holofote: labels.holofote,
    "tela-cheia": labels.telaCheia,
  };
  const toggles = [
    ...(hasRating
      ? [
          {
            key: "rating",
            label: labels.showRating,
            checked: showRating,
            onChange: setShowRating,
          },
        ]
      : []),
    {
      key: "date",
      label: labels.showDate,
      checked: showDate,
      onChange: setShowDate,
    },
  ];

  return (
    <>
      <DialogHeader>
        <DialogTitle>{labels.title}</DialogTitle>
      </DialogHeader>
      <DialogBody>
        <div className="flex justify-center">
          <SegmentedControl
            ariaLabel={labels.model}
            value={model}
            onChange={setModel}
            options={STORY_MODELS.map((value) => ({
              value,
              label: modelLabels[value],
            }))}
          />
        </div>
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
