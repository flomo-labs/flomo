import type { ComponentProps } from "react";
import { GoogleLogo } from "@/components/google-logo";
import { cn } from "@/lib/utils";

// Botão do Google seguindo o HTML e o CSS das diretrizes de marca (classes
// `gsi-material-button`), nos temas claro (fundo #FFFFFF, traço #747775,
// texto #1F1F1F) e escuro (fundo #131314, traço #8E918F, texto #E3E3E3), que
// acompanham o tema do app. Roboto Medium 14px com letter-spacing de 0,25px,
// logo de 20px com 10px à direita, 12px de padding lateral, 40px de altura
// (44px no toque) e a camada de estado (hover 8%, foco/clique 12%). As cores
// são da marca, não dos tokens do Flomo. Formato pílula (`border-radius: 20px`
// do CSS aprovado). Quem usa pode alargar e engrossar (a tela de entrar usa
// largura total e 48px no desktop).
export function GoogleButton({
  className,
  children,
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      type="submit"
      className={cn(
        "group relative h-10 w-auto max-w-[400px] min-w-min overflow-hidden rounded-[20px] border border-[#747775] bg-white dark:border-[#8E918F] dark:bg-[#131314] px-3 text-center align-middle font-(family-name:--font-roboto) text-sm tracking-[0.25px] whitespace-nowrap text-[#1F1F1F] dark:text-[#E3E3E3] transition-[background-color,border-color,box-shadow] duration-[218ms] outline-none select-none pointer-coarse:h-11 enabled:hover:shadow-[0_1px_2px_0_rgba(60,64,67,.30),0_1px_3px_1px_rgba(60,64,67,.15)] disabled:cursor-default disabled:border-[#1F1F1F1F] disabled:bg-[#FFFFFF61] dark:disabled:border-[#8E918F1F] dark:disabled:bg-[#13131461]",
        className,
      )}
      {...props}
    >
      <div className="absolute inset-0 bg-[#303030] opacity-0 transition-opacity dark:bg-white duration-[218ms] group-enabled:group-hover:opacity-[8%] group-enabled:group-focus:opacity-[12%] group-enabled:group-active:opacity-[12%]" />
      <div className="relative flex h-full w-full flex-row flex-nowrap items-center justify-between">
        <div className="mr-2.5 h-5 w-5 min-w-5 group-disabled:opacity-[38%]">
          <GoogleLogo className="block size-5" />
        </div>
        <span className="grow overflow-hidden align-top font-medium text-ellipsis group-disabled:opacity-[38%]">
          {children}
        </span>
      </div>
    </button>
  );
}
