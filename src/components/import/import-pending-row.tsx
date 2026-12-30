"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Poster } from "@/components/catalog/poster";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  IMPORT_SEARCH_MAX_LENGTH,
  IMPORT_SEARCH_MIN_LENGTH,
} from "@/contracts/import";
import type { CatalogRef } from "@/domain/catalog/types";
import type { ImportPendingRow as PendingData } from "@/domain/import/ports";

const refKey = (r: CatalogRef) => `${r.mediaType}:${r.externalId}`;

function describe(p: PendingData, count: number): string {
  const year = p.year ? ` (${p.year})` : "";
  // A pendência é da série, nunca do episódio (#581).
  if (p.kind === "episode") {
    return `${p.rawTitle} (${count} ${count === 1 ? "episódio" : "episódios"})`;
  }
  return `${p.rawTitle}${year}`;
}

const KIND_LABEL = { series: "Série", episode: "Série", movie: "Filme" };

// Um item sem correspondência certa (#224): o título do arquivo, até 5
// candidatos do catálogo (o mais provável já marcado) e Confirmar ou Ignorar.
// A linha não é um cartão: vive numa lista separada por divisor.
export type SearchedTitle = PendingData["candidates"][number];

export function ImportPendingRow({
  pending,
  count = 1,
  busy,
  onConfirm,
  onIgnore,
  onSearch,
}: {
  pending: PendingData;
  // Episódios da mesma série do arquivo resolvidos juntos (esta linha vale por todos).
  count?: number;
  busy: boolean;
  // `other`: o título veio da busca, não dos candidatos.
  onConfirm: (ref: CatalogRef, other: boolean) => void;
  onIgnore: () => void;
  // Busca outro título no catálogo; devolve null se falhar (o erro aparece na lista).
  onSearch: (query: string) => Promise<SearchedTitle[] | null>;
}) {
  const name = useId();
  const searchId = useId();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<SearchedTitle[] | null>(null);
  const [looking, setLooking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastRequest = useRef(0);
  const [chosen, setChosen] = useState<string | null>(
    pending.preselected ? refKey(pending.preselected) : null,
  );
  const shown = [
    ...pending.candidates,
    ...(found ?? []).filter(
      (f) => !pending.candidates.some((c) => refKey(c.ref) === refKey(f.ref)),
    ),
  ];
  const selected = shown.find((c) => refKey(c.ref) === chosen);

  // Ao abrir a busca, o foco vai para o campo (o link que o abriu some).
  useEffect(() => {
    if (searching) inputRef.current?.focus();
  }, [searching]);

  async function search() {
    const term = query.trim();
    if (term.length < IMPORT_SEARCH_MIN_LENGTH || looking || busy) return;
    const request = ++lastRequest.current;
    setLooking(true);
    try {
      const r = await onSearch(term);
      // Resposta velha ou busca que falhou: mantém o que já está na lista.
      if (request !== lastRequest.current || r === null) return;
      // O título já escolhido numa busca anterior não some da lista.
      const keep =
        selected && !r.some((f) => refKey(f.ref) === refKey(selected.ref))
          ? [selected]
          : [];
      setFound([...keep, ...r]);
    } catch {
      // A lista mostra o erro; aqui só deixa buscar de novo.
    } finally {
      if (request === lastRequest.current) setLooking(false);
    }
  }
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex flex-col gap-0.5">
        <p className="text-xs text-muted-foreground">
          {KIND_LABEL[pending.kind]} do arquivo
        </p>
        <p className="font-medium break-words">{describe(pending, count)}</p>
      </div>
      {shown.length > 0 ? (
        <RadioGroup
          aria-label={`Escolha o título certo para ${pending.rawTitle}`}
          value={chosen ?? ""}
          onValueChange={(value) => setChosen(String(value))}
          disabled={busy}
        >
          {shown.map((c) => {
            const id = `${name}-${refKey(c.ref)}`;
            const original =
              c.originalTitle && c.originalTitle !== c.title
                ? c.originalTitle
                : null;
            return (
              <div key={refKey(c.ref)} className="flex items-start gap-3">
                <RadioGroupItem
                  id={id}
                  value={refKey(c.ref)}
                  className="mt-1"
                />
                <Label
                  htmlFor={id}
                  className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 font-normal"
                >
                  <Poster
                    path={c.posterPath ?? null}
                    size="w92"
                    alt=""
                    className="w-12 shrink-0"
                  />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium break-words">
                      {c.title}
                      {c.releaseDate ? ` (${c.releaseDate.slice(0, 4)})` : ""}
                    </span>
                    {original ? (
                      <span className="text-xs text-muted-foreground break-words">
                        Título original: {original}
                      </span>
                    ) : null}
                  </span>
                </Label>
              </div>
            );
          })}
        </RadioGroup>
      ) : (
        <p className="text-sm text-muted-foreground">
          Não achamos nenhum título parecido no catálogo.
        </p>
      )}
      {searching ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={searchId}>Buscar outro título no catálogo</Label>
          <div className="flex gap-2">
            <Input
              id={searchId}
              ref={inputRef}
              value={query}
              maxLength={IMPORT_SEARCH_MAX_LENGTH}
              disabled={busy}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // Enter que confirma uma composição (IME) não é busca.
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void search();
                }
              }}
            />
            <Button
              variant="outline"
              size="lg"
              disabled={
                busy ||
                looking ||
                query.trim().length < IMPORT_SEARCH_MIN_LENGTH
              }
              onClick={() => void search()}
            >
              Buscar
            </Button>
          </div>
          <p role="status" className="text-xs text-muted-foreground">
            {looking
              ? "Buscando..."
              : found && found.length === 0
                ? "Nenhum resultado para essa busca."
                : found
                  ? `${found.length} resultado(s) acima, junto dos sugeridos.`
                  : ""}
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Nenhum é o certo?{" "}
          <button
            type="button"
            className="underline underline-offset-2"
            disabled={busy}
            onClick={() => setSearching(true)}
          >
            Nenhum desses: buscar outro título
          </button>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {/* Tamanho padrão de propósito: com `size="sm"` o `cn` do projeto perde a
            cor do texto do `default` (ver PR). */}
        {/* Sem título para escolher, não há o que confirmar (#581). */}
        {shown.length > 0 ? (
          <Button
            disabled={busy || !selected}
            onClick={() =>
              selected &&
              onConfirm(
                selected.ref,
                !pending.candidates.some(
                  (c) => refKey(c.ref) === refKey(selected.ref),
                ),
              )
            }
          >
            Confirmar
          </Button>
        ) : null}
        <Button variant="outline" disabled={busy} onClick={onIgnore}>
          Ignorar
        </Button>
      </div>
    </li>
  );
}
