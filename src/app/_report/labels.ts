import type { ReportLabels } from "@/components/report/report-dialog";
import { REPORT_REASONS } from "@/contracts/report";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

type Translator = {
  (key: string): string;
  raw(key: string): unknown;
};

// Textos do namespace `Report`, para comentário (`kind: "comment"`) e perfil.
export function reportLabels(
  t: Translator,
  kind: "comment" | "profile",
): ReportLabels {
  return {
    label: t("label"),
    aria: t.raw(kind === "comment" ? "commentAria" : "profileAria") as string,
    title: t("title"),
    subject: t.raw(
      kind === "comment" ? "commentSubject" : "profileSubject",
    ) as string,
    description: t("description"),
    reasons: Object.fromEntries(
      REPORT_REASONS.map((r) => [r, t(`reasons.${r}`)]),
    ) as ReportLabels["reasons"],
    reasonsLabel: t("reasonsLabel"),
    detailsLabel: t("detailsLabel"),
    detailsHint: t("detailsHint"),
    submit: t("submit"),
    cancel: t("cancel"),
    sent: t("sent"),
    rateLimited: RATE_LIMITED_MESSAGE,
    failed: t("failed"),
    loginRequired: t("loginRequired"),
  };
}
