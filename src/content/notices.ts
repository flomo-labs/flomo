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
  title: string;
  description: string;
  // Ação principal (leva a uma tela do app) e o seu rótulo.
  href: string;
  actionLabel: string;
  // Chave do acesso antecipado que o aviso anuncia.
  feature?: string;
};

export const notices: readonly Notice[] = [
  {
    id: "biblioteca-no-perfil",
    title: "Sua biblioteca agora aparece no perfil",
    description:
      "Quem pode ver o seu perfil passa a ver a sua biblioteca. Você escolhe se mostra a biblioteca e as suas notas, e a regra vale também para a biblioteca das outras pessoas. Vale conferir os seus ajustes.",
    href: "/configuracoes/privacidade",
    actionLabel: "Ver privacidade",
  },
  {
    id: "emails-de-notificacao",
    title: "Política de Privacidade atualizada",
    description:
      "Alguns avisos passam a chegar também por e-mail. A política descreve quais são, e em Configurações > Notificações dá para ver e ajustar.",
    href: "/privacidade",
    actionLabel: "Ver a política",
  },
  {
    id: "atividade-amigos",
    title: "Atividade dos amigos",
    description:
      "Quem segue você pode ver o que você assiste, comenta e curte, e as suas notas. O que você vê dos outros acompanha o que você compartilha. Vale conferir o que você compartilha.",
    href: "/configuracoes/privacidade",
    actionLabel: "Ver privacidade",
    feature: "atividade-amigos",
  },
];
