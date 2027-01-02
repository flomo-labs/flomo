import { cn } from "cn";

import { Card } from "@/components/ui/card";

// Grupo de Configurações (#256): cartão com título, frase de apoio e o
// conteúdo. `destructive` marca a zona de ação sem volta (borda vermelha
// suave). Um por assunto: perfil, formas de entrar, conta.
export function SettingsSection({
  title,
  description,
  destructive = false,
  titleOnlyOnDesktop = false,
  className,
  action,
  children,
}: {
  title: string;
  description?: string;
  destructive?: boolean;
  // No celular o título da tela já diz o nome do grupo.
  titleOnlyOnDesktop?: boolean;
  className?: string;
  // Botão à direita do título.
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card
      render={<section />}
      padding="none"
      className={cn(
        "flex flex-col gap-4 p-5",
        destructive && "ring-1 ring-destructive/50",
        className,
      )}
    >
      <header
        className={cn(
          "flex flex-wrap items-start gap-x-3 gap-y-2",
          // Sem mais nada no cabeçalho, ele não pode deixar um vão no celular.
          titleOnlyOnDesktop && !description && !action && "max-md:hidden",
        )}
      >
        <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
          <h2
            className={cn(
              "text-lg font-semibold",
              titleOnlyOnDesktop && "max-md:hidden",
            )}
          >
            {title}
          </h2>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="ml-auto">{action}</div> : null}
      </header>
      {children}
    </Card>
  );
}
