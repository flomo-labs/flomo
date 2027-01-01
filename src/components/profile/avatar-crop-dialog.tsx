"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import {
  clampCrop,
  initialCrop,
  MAX_ZOOM,
  MIN_ZOOM,
  sourceRect,
  zoomCrop,
  type CropState,
} from "@/lib/avatar-crop";

export type AvatarCropLabels = {
  title: string;
  description: string;
  zoom: string;
  confirm: string;
  cancel: string;
  loadFailed: string;
};

// Lado do quadrado de recorte na tela e da foto enviada (2x para telas nítidas).
const VIEW = 256;
const OUTPUT = 512;

// Recorte quadrado da foto antes do envio: arrastar move, o controle amplia.
// Devolve um JPEG de 512 px (o servidor ainda o reprocessa e guarda em 256 px
// WebP). Texto e envio ficam com quem chama (`AvatarEditor`).
export function AvatarCropDialog({
  file,
  labels,
  busy,
  onCancel,
  onConfirm,
}: {
  file: File | null;
  labels: AvatarCropLabels;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (photo: Blob) => void;
}) {
  const preview = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [failed, setFailed] = useState(false);
  const [crop, setCrop] = useState<CropState>({ zoom: 1, x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; from: CropState } | null>(null);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let bitmap: ImageBitmap | null = null;
    // `createImageBitmap` respeita a orientação do EXIF e dispensa criar um
    // endereço temporário para o arquivo.
    createImageBitmap(file).then(
      (decoded) => {
        if (cancelled) {
          decoded.close();
          return;
        }
        bitmap = decoded;
        setImage(decoded);
        setCrop(initialCrop(decoded, VIEW));
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      bitmap?.close();
      setImage(null);
      setFailed(false);
    };
  }, [file]);

  // A prévia é desenhada num canvas (em vez de um <img> com o endereço do
  // arquivo): mesma conta do recorte final, sem montar HTML com o endereço.
  useEffect(() => {
    const canvas = preview.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!image) return;
    const { sx, sy, size } = sourceRect(image, VIEW, crop);
    context.drawImage(
      image,
      sx,
      sy,
      size,
      size,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  }, [image, crop]);

  function confirm() {
    if (!image) return;
    const { sx, sy, size } = sourceRect(image, VIEW, crop);
    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT;
    canvas.height = OUTPUT;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(image, sx, sy, size, size, 0, 0, OUTPUT, OUTPUT);
    canvas.toBlob(
      (blob) => (blob ? onConfirm(blob) : setFailed(true)),
      "image/jpeg",
      0.9,
    );
  }

  return (
    <Dialog
      open={file !== null}
      onOpenChange={(open) => {
        if (!open && !busy) onCancel();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>{labels.description}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          {failed ? (
            <p role="alert" className="text-sm text-destructive">
              {labels.loadFailed}
            </p>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <div
                className="relative touch-none overflow-hidden rounded-full bg-muted ring-1 ring-border select-none"
                style={{ width: VIEW, height: VIEW }}
                onPointerDown={(event) => {
                  if (!image) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  drag.current = {
                    x: event.clientX,
                    y: event.clientY,
                    from: crop,
                  };
                }}
                onPointerMove={(event) => {
                  const d = drag.current;
                  if (!d || !image) return;
                  setCrop(
                    clampCrop(image, VIEW, {
                      zoom: d.from.zoom,
                      x: d.from.x + event.clientX - d.x,
                      y: d.from.y + event.clientY - d.y,
                    }),
                  );
                }}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
              >
                <canvas
                  ref={preview}
                  width={VIEW * 2}
                  height={VIEW * 2}
                  aria-hidden="true"
                  className="size-full"
                />
                {image ? null : <Spinner className="absolute inset-0 m-auto" />}
              </div>
              <label className="flex w-full max-w-64 items-center gap-3 text-sm text-muted-foreground">
                {labels.zoom}
                <input
                  type="range"
                  min={MIN_ZOOM}
                  max={MAX_ZOOM}
                  step={0.01}
                  value={crop.zoom}
                  disabled={!image}
                  onChange={(event) =>
                    image &&
                    setCrop(
                      zoomCrop(image, VIEW, crop, Number(event.target.value)),
                    )
                  }
                  className="flex-1 accent-primary"
                />
              </label>
            </div>
          )}
        </DialogBody>
        <DialogFooter layout="bar">
          <DialogClose render={<Button variant="outline" disabled={busy} />}>
            {labels.cancel}
          </DialogClose>
          <Button onClick={confirm} disabled={!image || busy}>
            {busy ? <Spinner /> : null}
            {labels.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
