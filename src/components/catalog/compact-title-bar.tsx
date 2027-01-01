"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "cn";

// Barra do celular depois de rolar as telas do título e do episódio (#1217):
// voltar, o nome e o menu no lugar do cabeçalho do app. Aparece quando o ponto
// em que o componente é posto (o fim do cabeçalho da tela) sai por cima.
export function CompactTitleBar({
  title,
  back,
  menu,
}: {
  title: string;
  back: ReactNode;
  menu?: ReactNode;
}) {
  const mark = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = mark.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setShown(!entry.isIntersecting && entry.boundingClientRect.top < 80),
      { rootMargin: "-64px 0px 0px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <span
        ref={mark}
        aria-hidden
        className="absolute bottom-0 left-0 size-px"
      />
      <div
        className={cn(
          "fixed inset-x-0 top-0 z-nav flex h-19 items-center gap-2 bg-background px-4 pb-3 transition-opacity motion-reduce:transition-none md:hidden",
          shown ? "opacity-100" : "invisible opacity-0",
        )}
      >
        {back}
        <p
          aria-hidden
          className="min-w-0 flex-1 truncate text-center text-base font-bold"
        >
          {title}
        </p>
        {menu ?? <span aria-hidden className="size-control-lg shrink-0" />}
      </div>
    </>
  );
}
