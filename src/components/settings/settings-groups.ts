import type { IconName } from "@/components/icon";

// Grupos de Configurações (#320): cada um é uma rota própria. A ordem é a da
// coluna do desktop e da lista do celular. Novos grupos entram aqui.
export const SETTINGS_INDEX_PATH = "/configuracoes";

export type SettingsGroup = {
  href: string;
  label: string;
  description: string;
  icon: IconName;
  // Funcionalidade em acesso antecipado: o grupo só aparece para quem a tem.
  feature?: string;
};

export const SETTINGS_GROUPS: readonly SettingsGroup[] = [
  {
    href: "/configuracoes/perfil",
    label: "Perfil",
    icon: "personCircle",
    description: "Nome, bio, nome de usuário e perfil privado",
  },
  {
    href: "/configuracoes/conta",
    label: "Conta",
    icon: "key",
    description: "Formas de entrar, seus dados e excluir conta",
  },
  {
    href: "/configuracoes/privacidade",
    label: "Privacidade",
    icon: "lock",
    description: "Pessoas silenciadas e bloqueadas",
  },
  {
    href: "/configuracoes/notificacoes",
    label: "Notificações",
    icon: "notifications",
    description: "O que avisa você e o que é sempre ativo",
  },
  {
    href: "/configuracoes/aparencia",
    label: "Aparência",
    icon: "contrast",
    description: "Tema claro, escuro ou automático",
  },
  {
    href: "/configuracoes/acesso-antecipado",
    label: "Acesso antecipado",
    icon: "sparkles",
    description: "Pedir acesso ou usar um código de convite",
  },
  {
    href: "/configuracoes/importar",
    label: "Importar",
    icon: "download",
    description: "Trazer seu histórico de outros serviços",
    feature: "importacao",
  },
];

// Tela dentro de um grupo (ex.: um serviço em Importar): devolve o grupo, que
// é para onde o Voltar leva.
export function parentSettingsGroup(
  pathname: string,
): SettingsGroup | undefined {
  return SETTINGS_GROUPS.find((g) => pathname.startsWith(`${g.href}/`));
}

// Grupos que a pessoa vê: os sem chave e os das funcionalidades liberadas.
export function visibleSettingsGroups(
  features: readonly string[],
): SettingsGroup[] {
  return SETTINGS_GROUPS.filter(
    (g) => g.feature === undefined || features.includes(g.feature),
  );
}
