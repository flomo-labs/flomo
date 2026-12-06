import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

// Cabeçalho de página (#543): o `h1` com o token `text-page-title`, apoio
// opcional abaixo e ação opcional à direita. Títulos de seção seguem no
// `SectionHeader`.
export function PageHeader({
  title,
  description,
  action,
  back,
  className,
}: {
  // Texto, ou texto com controle embutido.
  title: ReactNode;
  // Linha de apoio abaixo do título (texto suave).
  description?: ReactNode;
  // Ação à direita (botão, menu). Quando não cabe na linha, desce e continua
  // alinhada à direita, sem estourar a tela em 320 px.
  action?: ReactNode;
  // Voltar à esquerda do título (`BackLink variant="icon"`).
  back?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}
    >
      {back}
      {/* `basis-48` + `flex-1`: o título ocupa o que sobra e só então a ação
          desce; `min-w-0` deixa títulos longos quebrarem em vez de estourar. */}
      <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
        <h1 className="text-page-title break-words">{title}</h1>
        {description ? (
          <p className="text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action ? <div className="ml-auto min-w-0">{action}</div> : null}
    </header>
  );
}
