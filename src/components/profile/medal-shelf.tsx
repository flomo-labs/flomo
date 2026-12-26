"use client";

import Image from "next/image";
import { useId, useState } from "react";
import { SectionHeader } from "@/components/section-header";
import { ScrollHintRow } from "@/components/scroll-hint-row";
import { cardVariants } from "@/components/ui/card";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type ShelfMedal = {
  // Nome dos arquivos em `public/medalhas`: `<id>-192.webp` é a miniatura, sem
  // o ano e com menos peças, e `<id>-768.webp` é a original.
  id: string;
  name: string;
  caption: string;
  kind: string;
  about: string;
};

// Fileira de medalhas do perfil (#1030). Tocar abre a medalha em tamanho grande,
// no tom ameixa, em que o metal se destaca.
export function MedalShelf({
  title,
  closeLabel,
  medals,
}: {
  title: string;
  closeLabel: string;
  medals: ShelfMedal[];
}) {
  const headingId = useId();
  const [open, setOpen] = useState(false);
  // Continua guardada depois de fechar, para o diálogo não esvaziar na saída.
  const [medal, setMedal] = useState(medals[0]);
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <SectionHeader id={headingId} title={title} />
      <ScrollHintRow bleed>
        <ul className="flex w-max gap-3">
          {medals.map((item) => (
            <li key={item.id} className="flex">
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => {
                  setMedal(item);
                  setOpen(true);
                }}
                className={cn(
                  cardVariants({ interactive: true, padding: "lg" }),
                  "flex w-33 cursor-pointer flex-col items-center gap-2 text-center",
                )}
              >
                <Image
                  src={`/medalhas/${item.id}-192.webp`}
                  alt=""
                  width={192}
                  height={192}
                  unoptimized
                  className="size-18"
                />
                <span className="text-sm font-semibold">{item.name}</span>
                <span className="text-xs text-muted-foreground">
                  {item.caption}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </ScrollHintRow>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          data-rewatch-tone="plum"
          className="bg-rewatch text-rewatch-foreground"
        >
          <DialogHeader closeLabel={closeLabel}>
            <DialogTitle>{medal.name}</DialogTitle>
          </DialogHeader>
          <DialogBody className="justify-items-center gap-3 pb-8 text-center">
            <Image
              src={`/medalhas/${medal.id}-768.webp`}
              alt=""
              width={768}
              height={768}
              unoptimized
              className="size-52"
            />
            <p className="font-bold">{medal.kind}</p>
            <DialogDescription className="text-rewatch-soft">
              {medal.about}
            </DialogDescription>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </section>
  );
}
