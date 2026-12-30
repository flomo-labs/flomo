import type { ModeratorPermission } from "@/contracts/moderation";

// Seções da área de administração (/admin) e quem pode abrir cada uma. Cargo
// novo vira uma linha aqui mais um valor na tabela de
// cargos. A checagem final é sempre do servidor e do banco; este mapa só diz
// qual cargo vê qual seção. `admin` também tem o cargo de moderador (#671); a
// seção de curadoria entra com `moderator`.
export type AdminRole = "admin" | "moderator";

export type AdminSection = {
  key:
    | "acesso-antecipado"
    | "feedback"
    | "denuncias"
    | "contas"
    | "ideias"
    | "moderadores";
  href: string;
  label: string;
  roles: readonly AdminRole[];
  // Permissão de moderação que o moderador precisa ter (`admin` vale todas).
  permission?: ModeratorPermission;
};

export const ADMIN_SECTIONS: readonly AdminSection[] = [
  {
    key: "acesso-antecipado",
    href: "/admin/acesso-antecipado",
    label: "Acesso antecipado",
    roles: ["admin"],
  },
  // Respostas e uso do que está em acesso antecipado (#646).
  {
    key: "feedback",
    href: "/admin/feedback",
    label: "Feedback",
    roles: ["admin"],
  },
  // Fila de denúncias (#798). `admin` também tem o cargo de moderador; a
  // permissão `reports` é conferida pelo banco a cada leitura e ação.
  {
    key: "denuncias",
    href: "/admin/denuncias",
    label: "Denúncias",
    roles: ["moderator"],
    permission: "reports",
  },
  // Sanção sem denúncia e desfazer sanções (#964).
  {
    key: "contas",
    href: "/admin/contas",
    label: "Contas",
    roles: ["moderator"],
    permission: "sanctions",
  },
  // Fila e ordem das ideias de /em-breve (#934).
  {
    key: "ideias",
    href: "/admin/ideias",
    label: "Ideias",
    roles: ["moderator"],
    permission: "ideas",
  },
  // Gestão de moderadores (#804): só `admin`, sem permissão de moderação.
  {
    key: "moderadores",
    href: "/admin/moderadores",
    label: "Moderadores",
    roles: ["admin"],
  },
];

export function sectionsForRoles(roles: readonly AdminRole[]): AdminSection[] {
  return ADMIN_SECTIONS.filter((s) => s.roles.some((r) => roles.includes(r)));
}

export function canAccessSection(
  roles: readonly AdminRole[],
  key: AdminSection["key"],
): boolean {
  return sectionsForRoles(roles).some((s) => s.key === key);
}

// Seções que a pessoa realmente abre: o cargo basta para as do `admin`; as de
// moderador também pedem a permissão da seção, a menos que seja `admin`. Só
// organiza menus e atalhos: a decisão final é sempre do banco.
export function sectionsForStaff(
  roles: readonly AdminRole[],
  permissions: readonly ModeratorPermission[],
): AdminSection[] {
  const isAdmin = roles.includes("admin");
  return sectionsForRoles(roles).filter(
    (s) => isAdmin || !s.permission || permissions.includes(s.permission),
  );
}
