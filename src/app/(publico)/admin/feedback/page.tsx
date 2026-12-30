import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireAdminSection } from "@/app/_early-access/admin";
import { loadFeedbackAdmin } from "@/app/_early-access/feedback";
import { FeatureSelect } from "@/components/feedback/feature-select";
import { FeedbackAnswers } from "@/components/feedback/feedback-answers";
import { FeedbackSummary } from "@/components/feedback/feedback-summary";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { SettingsSection } from "@/components/settings-section";

export default function FeedbackAdminPage({
  searchParams,
}: PageProps<"/admin/feedback">) {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <FormSkeleton fields={3} />
        </LoadingRegion>
      }
    >
      <FeedbackAdmin searchParams={searchParams} />
    </Suspense>
  );
}

async function FeedbackAdmin({
  searchParams,
}: Pick<PageProps<"/admin/feedback">, "searchParams">) {
  const user = await requireAdminSection("feedback");
  const { funcionalidade } = await searchParams;
  const data = await loadFeedbackAdmin(
    user,
    typeof funcionalidade === "string" ? funcionalidade : undefined,
  );
  if (!data) notFound();
  const { features, selected, report } = data;
  return (
    <>
      <SettingsSection
        title="Feedback"
        description="Opinião e uso do que está em acesso antecipado."
      >
        {selected ? (
          <FeatureSelect features={features} value={selected} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Nenhuma funcionalidade cadastrada.
          </p>
        )}
        {report ? <FeedbackSummary summary={report.summary} /> : null}
      </SettingsSection>
      {selected && report ? (
        <SettingsSection title="Respostas">
          <FeedbackAnswers featureKey={selected} answers={report.answers} />
        </SettingsSection>
      ) : null}
    </>
  );
}
