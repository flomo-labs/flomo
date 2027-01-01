"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, use } from "react";
import {
  type SettingsGroup,
  visibleSettingsGroups,
} from "@/components/settings/settings-groups";
import { ListGroup } from "@/components/ui/list-group";
import { ListRow } from "@/components/ui/list-row";
import { cn } from "@/lib/utils";

// Grupos de Configurações (#320). Desktop: coluna à esquerda, item da tela
// atual em destaque. Celular: lista de linhas com seta, que leva à tela do
// grupo (a lista só aparece em /configuracoes). Trocar de grupo no desktop
// substitui a entrada do histórico, para o Voltar não passar por cada grupo.
// `groups` resolve depois (as funcionalidades da pessoa vêm do servidor): até
// lá a lista mostra só os grupos fixos, sem refazer o resto da tela.
export function SettingsNav({
  className,
  groups,
}: {
  className?: string;
  groups: Promise<readonly SettingsGroup[]>;
}) {
  return (
    <Suspense
      fallback={
        <SettingsNavList
          className={className}
          groups={visibleSettingsGroups([])}
        />
      }
    >
      <ResolvedNav className={className} groups={groups} />
    </Suspense>
  );
}

function ResolvedNav({
  className,
  groups,
}: {
  className?: string;
  groups: Promise<readonly SettingsGroup[]>;
}) {
  return <SettingsNavList className={className} groups={use(groups)} />;
}

function SettingsNavList({
  className,
  groups,
}: {
  className?: string;
  groups: readonly SettingsGroup[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <nav aria-label="Grupos de configurações" className={className}>
      <ListGroup
        render={<ul />}
        className="md:flex md:flex-col md:gap-1 md:[&>*+*]:before:hidden md:overflow-visible md:rounded-none md:bg-transparent md:shadow-none"
      >
        {groups.map((group) => {
          const current = pathname === group.href;
          const active = current || pathname.startsWith(`${group.href}/`);
          return (
            <li key={group.href}>
              <ListRow
                render={<Link href={group.href} />}
                aria-current={current ? "page" : active ? "true" : undefined}
                onClick={(event) => {
                  if (
                    !current &&
                    window.matchMedia("(min-width: 768px)").matches &&
                    !event.metaKey &&
                    !event.ctrlKey &&
                    !event.shiftKey
                  ) {
                    event.preventDefault();
                    router.replace(group.href);
                  }
                }}
                title={group.label}
                description={group.description}
                chevron
                titleClassName={active ? "md:font-medium" : "md:font-normal"}
                descriptionClassName="md:hidden"
                chevronClassName="md:hidden"
                className={cn(
                  "md:min-h-0 md:rounded-field md:px-3 md:py-2 md:text-sm md:text-muted-foreground md:hover:text-foreground",
                  active && "md:bg-muted md:text-foreground",
                )}
              />
            </li>
          );
        })}
      </ListGroup>
    </nav>
  );
}
