"use client";

import { Icon } from "@/components/icon";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type StarRatingLabels = {
  // Nome do grupo, ex.: "Sua nota".
  group: string;
  // Um texto por meia estrela, de 0,5 a 5 (10 itens), ex.: "3,5 estrelas".
  options: readonly string[];
  // Só leitura: descrição da média, ex.: "Média 4,2 de 5".
  readOnly?: string;
};

const STARS = 5;

// Estrelas com meia estrela. Valor em meias estrelas (1 a 10; as médias
// podem ter casas decimais). Com `onChange` é um grupo de 10 botões de rádio
// (setas mudam a nota, Tab entra e sai); sem ele, só mostra o valor.
export function StarRating({
  value,
  onChange,
  onReselect,
  disabled = false,
  labels,
  className,
  size = "md",
  starClassName,
  whole = false,
}: {
  value: number | null;
  onChange?: (halfStars: number) => void;
  // Tocar de novo na nota que já está marcada (em vez de trocá-la): tira a
  // nota, sem precisar de um botão de apagar ao lado.
  onReselect?: () => void;
  disabled?: boolean;
  labels: StarRatingLabels;
  className?: string;
  // "sm": estrelas pequenas e cinza, para um valor de apoio (a média ao lado
  // de outros metadados) sem competir com a nota do usuário. "lg": alvos de
  // toque maiores, para a nota num bottom sheet; "xl": ainda maiores, para a nota da tela do episódio. "xs": estrelas coloridas
  // um pouco menores, para caber dentro de um botão em pílula.
  size?: "sm" | "xs" | "md" | "lg" | "xl";
  // Cor das estrelas preenchidas, no lugar da cor de destaque (`size` "sm"
  // continua cinza sem esta classe). Usado no cartão da média do título.
  starClassName?: string;
  // Só estrelas inteiras: um botão por estrela e setas de uma em uma.
  whole?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  const interactive = Boolean(onChange) && !disabled;
  const shown = hover ?? value ?? 0;
  const selected = value === null ? null : Math.round(value);

  const box = {
    sm: "size-3.5",
    xs: "size-5",
    md: "size-6",
    lg: "size-10",
    xl: "size-10",
  }[size];
  const stars = Array.from({ length: STARS }, (_, i) => {
    const fill = Math.min(Math.max(shown / 2 - i, 0), 1) * 100;
    return (
      <span key={i} className={cn("relative inline-flex", box)}>
        <Icon
          name="star"
          filled
          className={cn("star-empty text-muted-foreground/30", box)}
        />
        <span
          className="absolute inset-y-0 left-0 overflow-hidden"
          style={{ width: `${fill}%` }}
        >
          <Icon
            name="star"
            filled
            className={cn(
              box,
              size === "sm" && !starClassName
                ? "text-muted-foreground"
                : (starClassName ?? "text-accent-text"),
            )}
          />
        </span>
        {onChange
          ? (whole ? [i * 2 + 2] : [i * 2 + 1, i * 2 + 2]).map((half) => (
              <button
                key={half}
                ref={(node) => {
                  radios.current[half - 1] = node;
                }}
                type="button"
                role="radio"
                aria-checked={selected === half}
                aria-label={labels.options[half - 1]}
                disabled={disabled}
                tabIndex={(selected ?? (whole ? 2 : 1)) === half ? 0 : -1}
                className={cn(
                  "absolute inset-y-0 rounded-sm focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed",
                  whole ? "inset-x-0" : "w-1/2",
                  !whole && (half % 2 === 1 ? "left-0" : "right-0"),
                )}
                onMouseEnter={() => interactive && setHover(half)}
                onMouseLeave={() => setHover(null)}
                onClick={() => {
                  // Em tela de toque o mouseenter simulado não é desfeito;
                  // sem isto a pré-visualização ficaria no lugar da nota.
                  setHover(null);
                  if (onReselect && half === selected) onReselect();
                  else onChange(half);
                }}
              />
            ))
          : null}
      </span>
    );
  });

  if (!onChange) {
    return (
      <span
        role="img"
        aria-label={labels.readOnly}
        // A massa da estrela fica abaixo do centro da caixa: sobe 1px no
        // tamanho pequeno para alinhar com o texto da linha.
        className={cn(
          "inline-flex",
          size === "sm" && "-translate-y-px",
          className,
        )}
      >
        {stars}
      </span>
    );
  }

  function move(delta: number) {
    const step = whole ? 2 : 1;
    const next = Math.min(
      Math.max((selected ?? 0) + delta * step, step),
      STARS * 2,
    );
    if (next === selected) return;
    onChange?.(next);
    radios.current[next - 1]?.focus();
  }

  return (
    <span
      role="radiogroup"
      aria-label={labels.group}
      className={cn("inline-flex", className)}
      onKeyDown={(event) => {
        if (!interactive) return;
        const delta =
          event.key === "ArrowRight" || event.key === "ArrowUp"
            ? 1
            : event.key === "ArrowLeft" || event.key === "ArrowDown"
              ? -1
              : 0;
        if (delta === 0) return;
        event.preventDefault();
        move(delta);
      }}
    >
      {stars}
    </span>
  );
}
