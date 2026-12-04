"use client";

import type { SyntheticEvent } from "react";
import { Icon } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { contactEmail } from "@/content/legal";
import { buildReportMailto, fillReportTemplate } from "@/lib/report-mailto";

export type ReportLabels = {
  // Texto do botão e nome acessível (com `{name}`).
  label: string;
  aria: string;
  subject: string;
  // Corpo do e-mail; `{url}` vira o endereço da página aberta no clique.
  body: string;
};

// Denunciar conteúdo de outra pessoa (#483): abre o e-mail de contato já
// preenchido, sem tela nem tabela (a moderação completa é a #89). `values`
// entra no corpo do e-mail ({id}, {handle}, ...); o `{url}` é o da página
// onde a pessoa está, lido no clique para valer também após a navegação
// no app.
export function ReportLink({
  labels,
  name,
  values,
}: {
  labels: ReportLabels;
  name: string;
  values: Record<string, string>;
}) {
  const subject = labels.subject;
  const build = (url: string) =>
    buildReportMailto(
      contactEmail,
      subject,
      fillReportTemplate(labels.body, { ...values, url }),
    );

  // Preenche o endereço da página antes de qualquer uso do link (clique, clique
  // do meio, menu de contexto, foco), para o e-mail sempre sair com ele.
  const fillUrl = (event: SyntheticEvent<HTMLAnchorElement>) => {
    event.currentTarget.href = build(window.location.href);
  };

  return (
    <a
      href={build("")}
      aria-label={fillReportTemplate(labels.aria, { name })}
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "text-muted-foreground",
      )}
      onClick={fillUrl}
      onAuxClick={fillUrl}
      onContextMenu={fillUrl}
      onMouseEnter={fillUrl}
      onFocus={fillUrl}
    >
      <Icon name="flag" />
      {labels.label}
    </a>
  );
}
