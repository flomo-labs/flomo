// Seções da área de administração (/admin) e quem pode abrir cada uma. Cargo
// novo vira uma linha aqui mais um valor na tabela de
// cargos. A checagem final é sempre do servidor e do banco; este mapa só diz
// qual cargo vê qual seção. `admin` também tem o cargo de moderador (#671); a
// seção de curadoria e a fila de denúncias (#798) entram com `moderator`.
export type AdminRole = "admin" | "moderator";

export type AdminSection = {
  key: "acesso-antecipado";
  href: string;
  label: string;
  roles: readonly AdminRole[];
};

export const ADMIN_SECTIONS: readonly AdminSection[] = [
  {
    key: "acesso-antecipado",
    href: "/admin/acesso-antecipado",
    label: "Acesso antecipado",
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
