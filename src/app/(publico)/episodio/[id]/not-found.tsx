import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export default async function EpisodeNotFound() {
  const t = await getTranslations("Episode");
  const tt = await getTranslations("Title");
  return (
    <div className="flex flex-col items-start gap-3">
      <PageHeader title={t("notFound")} description={t("notFoundHint")} />
      <Button render={<Link href="/descobrir" />} nativeButton={false}>
        {tt("backToSearch")}
      </Button>
    </div>
  );
}
