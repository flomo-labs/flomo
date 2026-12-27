// Grupos de Configurações (#320): cada um é uma rota própria. A ordem é a da
// coluna do desktop e da lista do celular. Novos grupos entram aqui.
export const SETTINGS_INDEX_PATH = "/configuracoes";

export type SettingsGroup = {
  href: string;
  label: string;
  description: string;
  // Funcionalidade em acesso antecipado: o grupo só aparece para quem a tem.
  feature?: string;
};

export const SETTINGS_GROUPS: readonly SettingsGroup[] = [
  {
    href: "/configuracoes/perfil",
    label: "Perfil",
    description: "Nome, bio, nome de usuário e perfil privado",
  },
  {
    href: "/configuracoes/conta",
    label: "Conta",
    description: "Formas de entrar, senha e excluir conta",
  },
  {
    href: "/configuracoes/privacidade",
    label: "Privacidade",
    description: "Pessoas bloqueadas",
  },
  {
    href: "/configuracoes/notificacoes",
    label: "Notificações",
    description: "O que avisa você e o que é sempre ativo",
  },
  {
    href: "/configuracoes/aparencia",
    label: "Aparência",
    description: "Tema claro, escuro ou automático",
  },
  {
    href: "/configuracoes/acesso-antecipado",
    label: "Acesso antecipado",
    description: "Pedir acesso ou usar um código de convite",
  },
  {
    href: "/configuracoes/importar",
    label: "Importar",
    description:
      "Trazer seu histórico do TV Time, do Letterboxd ou do Suite TV",
    feature: "importacao",
  },
  {
    href: "/configuracoes/extensao",
    label: "Extensão do navegador",
    description: "Conectar e desconectar a extensão",
    feature: "extensao",
  },
];

// Grupos que a pessoa vê: os sem chave e os das funcionalidades liberadas.
export function visibleSettingsGroups(
  features: readonly string[],
): SettingsGroup[] {
  return SETTINGS_GROUPS.filter(
    (g) => g.feature === undefined || features.includes(g.feature),
  );
}
