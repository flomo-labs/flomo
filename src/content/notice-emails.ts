// E-mail único de aviso de lançamento (#783), para quem já tem conta. Cada
// entrada completa um aviso de `notices.ts` (mesmo `id`, mesmo destino) com o
// que só o e-mail precisa. Mesmo tom neutro do banner: só o que a pessoa nota
// no uso, sem limites de idade, valores nem regras internas (#757). Frases
// sem ponto e vírgula.
//
// Quem recebe: contas criadas antes de `registeredBefore`, com e-mail
// confirmado, data de nascimento informada e 18 anos ou mais, que não pediram
// para deixar de receber. Menores e quem não informou a data veem só o banner.
export type NoticeEmail = {
  subject: string;
  preheader: string;
  title: string;
  paragraphs: readonly string[];
  buttonLabel: string;
  // Só recebe quem criou a conta antes deste instante (ISO 8601).
  registeredBefore: string;
};

export const noticeEmails: Readonly<Record<string, NoticeEmail>> = {
  "biblioteca-no-perfil": {
    subject: "Sua biblioteca agora aparece no perfil",
    preheader: "Confira quem vê a sua biblioteca e as suas notas.",
    title: "Sua biblioteca agora aparece no perfil",
    paragraphs: [
      "Quem pode ver o seu perfil no Flomo passa a ver a sua biblioteca. Você escolhe se mostra a biblioteca e as suas notas, e a mesma escolha vale para a biblioteca das outras pessoas.",
      "Vale conferir os seus ajustes de privacidade.",
    ],
    buttonLabel: "Ver privacidade",
    registeredBefore: "2026-12-13T00:00:00Z",
  },
  // Liberada para todos em 29/12: só quem já tinha conta recebe.
  "atividade-amigos": {
    subject: "Atividade dos amigos no Flomo",
    preheader: "Confira o que você compartilha com quem segue você.",
    title: "Atividade dos amigos",
    paragraphs: [
      "Quem segue você no Flomo pode ver o que você assiste, comenta e curte, e as suas notas. O que você vê dos outros acompanha o que você compartilha.",
      "Você escolhe o que compartilha, item por item, nos seus ajustes de privacidade.",
    ],
    buttonLabel: "Ver privacidade",
    registeredBefore: "2026-12-30T00:00:00Z",
  },
};
