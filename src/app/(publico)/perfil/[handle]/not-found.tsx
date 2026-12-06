import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

export default async function ProfileNotFound() {
  const t = await getTranslations("Profile");
  return (
    <div className="flex flex-col items-start gap-3">
      <PageHeader title={t("notFoundTitle")} description={t("notFound")} />
      <Button render={<Link href="/" />} nativeButton={false}>
        Flomo
      </Button>
    </div>
  );
}
