import Link from "next/link";
import type { ReactNode } from "react";
import { UserAvatar } from "@/components/profile/user-avatar";

export type PersonRowPerson = {
  handle: string;
  displayName: string | null;
  avatarUrl?: string | null;
};

// Lista de pessoas (nome, @handle e foto): usada nas listas de seguidores e de
// seguindo, na busca de pessoas e nas solicitações pendentes. As linhas formam
// um cartão com divisórias; no computador, duas colunas lado a lado (em ordem
// de leitura, então carregar mais não muda ninguém de lugar). O `ul` é do
// `PersonList`; cada linha é um `PersonRow`, com `children` para o que vem à
// direita (botões).
export function PersonList({ children }: { children: ReactNode }) {
  return (
    <ul className="grid md:grid-cols-2 md:gap-x-3 [&>li+li]:before:absolute [&>li+li]:before:top-0 [&>li+li]:before:right-3 [&>li+li]:before:left-15 [&>li+li]:before:h-px [&>li+li]:before:bg-border [&>li:first-child]:rounded-t-card [&>li:last-child]:rounded-b-card md:[&>li:nth-child(-n+2)]:rounded-t-card md:[&>li:nth-child(2)]:before:hidden md:[&>li:nth-last-child(-n+2)]:rounded-b-card">
      {children}
    </ul>
  );
}

export function PersonRow({
  person,
  badge,
  children,
}: {
  person: PersonRowPerson;
  // Selo abaixo do @handle (ex.: "Segue você").
  badge?: ReactNode;
  children?: ReactNode;
}) {
  const name = person.displayName ?? `@${person.handle}`;
  return (
    <li className="relative flex flex-wrap items-center justify-end gap-x-3 gap-y-2 bg-surface p-3">
      <Link
        href={`/@${person.handle}`}
        className="flex min-h-touch min-w-36 flex-1 items-center gap-3"
      >
        <UserAvatar
          avatarUrl={person.avatarUrl}
          displayName={person.displayName}
          handle={person.handle}
        />
        <span className="flex min-w-0 flex-col items-start gap-0.5">
          <span className="font-semibold break-words">{name}</span>
          {/* Sem nome, o handle já é o nome: não repete. */}
          {person.displayName ? (
            <span className="text-sm break-all text-muted-foreground">
              @{person.handle}
            </span>
          ) : null}
          {badge}
        </span>
      </Link>
      {children ? (
        <div className="flex items-center gap-2">{children}</div>
      ) : null}
    </li>
  );
}
