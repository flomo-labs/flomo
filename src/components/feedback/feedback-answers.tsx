import { PersonIdentity } from "@/components/early-access/person-identity";
import { formatShortDate } from "@/components/early-access/labels";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import type { FeedbackAnswer } from "@/domain/early-access/feedback-ports";
import { FEATURE_QUESTIONS, WEEKLY_CHOICES } from "./feature-questions";

const labelOf = (
  choices: readonly { value: string; label: string }[] | undefined,
  value: string,
) => choices?.find((c) => c.value === value)?.label ?? value;

function details(featureKey: string, answer: FeedbackAnswer) {
  return [
    formatShortDate(answer.createdAt),
    answer.kind === "card" ? "Cartão" : "Botão",
    answer.rating === null ? null : `Nota ${answer.rating} de 5`,
    answer.wouldUseWeekly === null
      ? null
      : `Toda semana: ${labelOf(WEEKLY_CHOICES, answer.wouldUseWeekly)}`,
    answer.extraAnswer === null
      ? null
      : `Pergunta própria: ${labelOf(FEATURE_QUESTIONS[featureKey]?.choices, answer.extraAnswer)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

// Respostas de uma funcionalidade, das mais novas para as mais antigas.
export function FeedbackAnswers({
  featureKey,
  answers,
}: {
  featureKey: string;
  answers: FeedbackAnswer[];
}) {
  if (answers.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Nenhuma resposta ainda.</p>
    );
  }
  return (
    <SettingsRows>
      {answers.map((answer) => (
        <SettingsRow key={answer.id} className="flex-col items-start gap-2">
          <PersonIdentity profile={answer.profile} fallbackName="Sem perfil">
            <span className="text-sm text-muted-foreground">
              {details(featureKey, answer)}
            </span>
          </PersonIdentity>
          {answer.comment ? (
            <p className="text-sm break-words whitespace-pre-wrap">
              {answer.comment}
            </p>
          ) : null}
        </SettingsRow>
      ))}
    </SettingsRows>
  );
}
