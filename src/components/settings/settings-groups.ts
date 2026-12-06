// Grupos de Configurações (#320): cada um é uma rota própria. A ordem é a da
// coluna do desktop e da lista do celular. Novos grupos entram aqui.
export const SETTINGS_INDEX_PATH = "/configuracoes";

export const SETTINGS_GROUPS = [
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
    href: "/configuracoes/aparencia",
    label: "Aparência",
    description: "Tema claro, escuro ou automático",
  },
  {
    href: "/configuracoes/acesso-antecipado",
    label: "Acesso antecipado",
    description: "Pedir acesso ou usar um código de convite",
  },
] as const;
