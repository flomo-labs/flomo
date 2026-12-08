import { Card } from "@/components/ui/card";
import { cn } from "cn";

// Tipografia dos textos longos (páginas legais e Sobre). Largura de leitura
// (`max-w-reading`), seções em cartões (`ProseSection`) e, quando há, o
// resumo no topo (`ProseSummary`).
export function Prose({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex max-w-reading flex-col gap-4 leading-relaxed",
        "[&_a]:underline [&_a]:underline-offset-4",
        "[&_h2]:text-section-title",
        "[&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5",
        className,
      )}
      {...props}
    />
  );
}

// Seção de texto: um cartão com o título (`h2`) e o conteúdo.
export function ProseSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card render={<section />} padding="lg" className="flex flex-col gap-3">
      <h2>{title}</h2>
      {children}
    </Card>
  );
}

// Resumo no topo da página: o que a pessoa mais precisa saber, em poucas
// linhas, antes do texto completo.
export function ProseSummary({
  title = "Em resumo",
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <Card
      render={<section />}
      variant="highlight"
      padding="lg"
      className="flex flex-col gap-3"
    >
      <h2>{title}</h2>
      {children}
    </Card>
  );
}
