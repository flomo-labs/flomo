import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

export default async function TitleNotFound() {
  const t = await getTranslations("Title");
  return (
    <div className="flex flex-col items-start gap-3">
      <PageHeader title={t("notFound")} description={t("notFoundHint")} />
      <Button render={<Link href="/descobrir" />} nativeButton={false}>
        {t("backToSearch")}
      </Button>
    </div>
  );
}
