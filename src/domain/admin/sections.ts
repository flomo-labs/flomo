// Seções da área de administração (/admin) e quem pode abrir cada uma. Cargo
// novo vira uma linha aqui mais um valor na tabela de
// cargos. A checagem final é sempre do servidor e do banco; este mapa só diz
// qual cargo vê qual seção. `admin` também tem o cargo de moderador (#671); a
// seção de curadoria entra com `moderator`.
export type AdminRole = "admin" | "moderator";

export type AdminSection = {
  key: "acesso-antecipado" | "denuncias";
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
  // Fila de denúncias (#798). `admin` também tem o cargo de moderador; a
  // permissão `reports` é conferida pelo banco a cada leitura e ação.
  {
    key: "denuncias",
    href: "/admin/denuncias",
    label: "Denúncias",
    roles: ["moderator"],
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
