"use client";

import { useState } from "react";
import { findAccountToSanction } from "@/app/_moderation/actions";
import { PaginationNav } from "@/components/pagination-nav";
import { SettingsSection } from "@/components/settings-section";
import type { SanctionAccount } from "@/domain/moderation/ports";
import { AccountSearch } from "./account-search";
import { fill, type AccountLabels, type SanctionLabels } from "./labels";
import { RestrictedAccountList } from "./restricted-account-list";
import { SanctionDialog } from "./sanction-dialog";

// Seção "Contas" de /admin (#964): sanção sem denúncia e desfazer sanções. A
// busca e a lista abrem o mesmo `SanctionDialog`, com o histórico da pessoa.
export function AccountSanctions({
  accounts,
  page,
  hasMore,
  canBan,
  labels,
  sanctionLabels,
}: {
  accounts: SanctionAccount[];
  page: number;
  hasMore: boolean;
  canBan: boolean;
  labels: AccountLabels;
  sanctionLabels: SanctionLabels;
}) {
  const [found, setFound] = useState<SanctionAccount | null>(null);
  const [target, setTarget] = useState<{
    userId: string;
    name: string;
    reportId: null;
  } | null>(null);

  function open(account: SanctionAccount) {
    setTarget({
      userId: account.userId,
      name: account.displayName ?? account.handle,
      reportId: null,
    });
  }

  // A lista vem do servidor e se atualiza sozinha; o resultado da busca é
  // lido de novo quando o diálogo fecha.
  function close() {
    setTarget(null);
    if (!found) return;
    findAccountToSanction(found.handle)
      .then((result) => setFound(result.ok ? result.value.account : null))
      .catch(() => setFound(null));
  }

  return (
    <>
      <SettingsSection
        title={labels.searchTitle}
        description={labels.searchDescription}
      >
        <AccountSearch
          account={found}
          onResult={setFound}
          onManage={open}
          labels={labels}
        />
      </SettingsSection>
      <SettingsSection
        title={labels.listTitle}
        description={labels.listDescription}
      >
        <RestrictedAccountList
          accounts={accounts}
          empty={page > 1 ? labels.emptyPage : labels.empty}
          onManage={open}
          labels={labels}
        />
        <PaginationNav
          page={page}
          // O total não é conhecido: só se sabe se existe a página seguinte.
          lastPage={hasMore ? page + 1 : page}
          hrefOf={(n) =>
            n === 1 ? "/admin/contas" : `/admin/contas?pagina=${n}`
          }
          labels={{
            aria: labels.pagination,
            previous: labels.previous,
            next: labels.next,
            goTo: (n) => fill(labels.goToPage, { page: String(n) }),
          }}
        />
      </SettingsSection>
      <SanctionDialog
        key={target?.userId ?? "none"}
        target={target}
        canBan={canBan}
        onClose={close}
        labels={sanctionLabels}
      />
    </>
  );
}
