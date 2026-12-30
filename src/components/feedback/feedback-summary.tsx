import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import type { FeedbackSummary as Summary } from "@/domain/early-access/feedback-ports";

const number = (value: number | null, suffix = "") =>
  value === null ? "Sem dados" : `${value.toLocaleString("pt-BR")}${suffix}`;

// Números da funcionalidade, sem texto de ninguém. Cada pessoa conta uma vez.
export function FeedbackSummary({ summary }: { summary: Summary }) {
  const rows: [string, string][] = [
    ["Pessoas no acesso antecipado", number(summary.members)],
    ["Ativaram", number(summary.activated)],
    ["Concluíram", number(summary.completed)],
    ["Desfizeram", number(summary.undone)],
    ["Respostas", number(summary.responses)],
    ["Pessoas que responderam", number(summary.respondents)],
    ["Nota média", number(summary.ratingAverage)],
    ["Nota mediana", number(summary.ratingMedian)],
    ["Usariam toda semana", number(summary.weeklyYesPercent, "%")],
  ];
  return (
    <SettingsRows>
      {rows.map(([title, value]) => (
        <SettingsRow key={title}>
          <span>{title}</span>
          <span className="text-sm text-muted-foreground">{value}</span>
        </SettingsRow>
      ))}
    </SettingsRows>
  );
}
