import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { loadRoles, requireAdminSection } from "@/app/_early-access/admin";
import { loadRestrictedAccountList } from "@/app/_moderation/actions";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { AccountSanctions } from "@/components/moderation/account-sanctions";
import type {
  AccountLabels,
  SanctionLabels,
} from "@/components/moderation/labels";

// O banco entrega as contas restritas em páginas deste tamanho (#963).
const PAGE_SIZE = 100;

export default function AccountsAdminPage({
  searchParams,
}: PageProps<"/admin/contas">) {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <FormSkeleton fields={3} />
        </LoadingRegion>
      }
    >
      <AccountsAdmin searchParams={searchParams} />
    </Suspense>
  );
}

async function AccountsAdmin({
  searchParams,
}: Pick<PageProps<"/admin/contas">, "searchParams">) {
  await requireAdminSection("contas");
  const { pagina } = await searchParams;
  const page = Math.max(1, Math.floor(Number(pagina)) || 1);
  // `null` sem a permissão `sanctions`: a rota se comporta como inexistente.
  const [list, roles, t] = await Promise.all([
    loadRestrictedAccountList((page - 1) * PAGE_SIZE),
    loadRoles(),
    getTranslations("moderacao"),
  ]);
  if (!list) notFound();
  return (
    <AccountSanctions
      accounts={list.accounts}
      page={page}
      hasMore={list.hasMore}
      canBan={roles.includes("admin")}
      labels={t.raw("contas") as AccountLabels}
      sanctionLabels={t.raw("sancoes") as SanctionLabels}
    />
  );
}
