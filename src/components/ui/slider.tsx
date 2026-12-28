"use client";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn } from "cn";

// Slider do Base UI (#437), de um ou mais pontos: trilha de 6px, parte
// escolhida em `primary` e ponto de 24px com alvo de toque de 44px (a área
// invisível). `thumbLabels` tem um nome acessível por ponto e define quantos
// pontos existem.
function Slider({
  className,
  thumbLabels,
  getValueText,
  ...props
}: SliderPrimitive.Root.Props<number[]> & {
  thumbLabels: readonly string[];
  getValueText?: (value: number) => string;
}) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn("w-full", className)}
      {...props}
    >
      <SliderPrimitive.Control className="flex h-touch w-full cursor-pointer touch-none items-center px-3 select-none">
        <SliderPrimitive.Track className="h-1.5 w-full rounded-full bg-field-fill">
          <SliderPrimitive.Indicator className="rounded-full bg-primary" />
          {thumbLabels.map((label, index) => (
            <SliderPrimitive.Thumb
              key={label}
              index={index}
              getAriaLabel={() => label}
              getAriaValueText={
                getValueText ? (_, value) => getValueText(value) : undefined
              }
              className="size-6 rounded-full border border-field-border bg-primary-foreground shadow-elevation-1 outline-none after:absolute after:-inset-2.5 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            />
          ))}
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
