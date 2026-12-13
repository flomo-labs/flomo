"use client";

import { toast } from "sonner";
import { decideRequest } from "@/app/_early-access/actions";
import type { ProfileSummary } from "@/domain/early-access/ports";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { PersonIdentity } from "./person-identity";
import { fill, formatShortDate, personName, type AdminLabels } from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";

export type RequestItem = {
  userId: string;
  profile: ProfileSummary | null;
  createdAt: Date;
};

// Fila de pedidos pendentes em tabela (#851): pessoa, data do pedido, Aprovar
// (coloca a pessoa no programa) e Recusar. A ordem original é do mais antigo
// ao mais novo. Os dois botões têm o mesmo tamanho e, no celular, ficam no
// rodapé do cartão (são duas ações).
export function RequestQueue({
  requests,
  labels,
}: {
  requests: RequestItem[];
  labels: AdminLabels;
}) {
  const { pending, run } = useEarlyAccessAction(labels.failed);

  function decide(item: RequestItem, decision: "approved" | "denied") {
    const name = personName(item, labels);
    run(
      () => decideRequest({ userId: item.userId, decision }),
      () =>
        toast.success(
          fill(decision === "approved" ? labels.approved : labels.denied, {
            name,
          }),
        ),
    );
  }

  const columns: DataTableColumn<RequestItem>[] = [
    {
      id: "person",
      header: labels.personColumn,
      primary: true,
      sortValue: (r) => personName(r, labels),
      cell: (r) => (
        <PersonIdentity
          profile={r.profile}
          fallbackName={personName(r, labels)}
        />
      ),
    },
    {
      id: "date",
      header: labels.requestedAtColumn,
      sortValue: (r) => r.createdAt.getTime(),
      cell: (r) => formatShortDate(r.createdAt),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={requests}
      getRowKey={(r) => r.userId}
      caption={labels.requestsTitle}
      actionsHeader={labels.actionsColumn}
      empty={labels.requestsEmpty}
      actions={(item) => {
        const name = personName(item, labels);
        return (
          <>
            <Button
              size="sm"
              disabled={pending}
              aria-label={fill(labels.approveAria, { name })}
              onClick={() => decide(item, "approved")}
            >
              {labels.approve}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              aria-label={fill(labels.denyAria, { name })}
              onClick={() => decide(item, "denied")}
            >
              {labels.deny}
            </Button>
          </>
        );
      }}
    />
  );
}
