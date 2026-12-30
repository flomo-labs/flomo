import type { WeeklyUseAnswer } from "@/contracts/feature-feedback";

export type Choice = { value: string; label: string };

export const WEEKLY_QUESTION = "Você usaria isso toda semana?";
export const WEEKLY_CHOICES: readonly (Choice & {
  value: WeeklyUseAnswer;
})[] = [
  { value: "yes", label: "Sim" },
  { value: "maybe", label: "Talvez" },
  { value: "no", label: "Não" },
];

// Pergunta própria de cada funcionalidade, por chave, com respostas fixas. Sem
// entrada, o formulário não a mostra.
export const FEATURE_QUESTIONS: Record<
  string,
  { question: string; choices: readonly Choice[] }
> = {
  importacao: {
    question: "O que você importou veio certo?",
    choices: [
      { value: "yes", label: "Sim" },
      { value: "mostly", label: "Quase tudo" },
      { value: "no", label: "Não" },
    ],
  },
};
