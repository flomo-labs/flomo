// Avisos ativos do app (#762): um banner dispensável, mostrado a quem está
// logado até a pessoa dispensar (guardado só no navegador, por aviso). Texto
// neutro, só com o que a pessoa nota no uso: sem limites de idade, valores
// nem regras internas (#757). Para publicar um aviso novo, acrescente uma
// entrada com `id` único; para encerrar, remova a entrada. O mais novo vai no
// fim e só um aparece por vez (o primeiro ainda não dispensado). Aviso com
// `feature` só aparece a quem tem essa funcionalidade liberada: ele entra no
// ar junto com a liberação, sem novo deploy.

export type Notice = {
  id: string;
  // Frase curta: é o único texto do aviso, que cabe numa linha.
  title: string;
  // Ação principal (leva a uma tela do app) e o seu rótulo.
  href: string;
  actionLabel: string;
  // Chave do acesso antecipado que o aviso anuncia.
  feature?: string;
};

export const notices: readonly Notice[] = [
  {
    id: "biblioteca-no-perfil",
    title: "Sua biblioteca aparece no perfil",
    href: "/configuracoes/privacidade",
    actionLabel: "Ajustar",
  },
  {
    id: "emails-de-notificacao",
    title: "Política de Privacidade atualizada",
    href: "/privacidade",
    actionLabel: "Ver",
  },
  {
    id: "atividade-amigos",
    title: "Quem segue você vê sua atividade",
    href: "/configuracoes/privacidade",
    actionLabel: "Ajustar",
    feature: "atividade-amigos",
  },
];
