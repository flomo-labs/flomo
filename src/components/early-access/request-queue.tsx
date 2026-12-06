"use client";

import { toast } from "sonner";
import { decideRequest } from "@/app/_early-access/actions";
import type { ProfileSummary } from "@/domain/early-access/ports";
import { Button } from "@/components/ui/button";
import { PersonIdentity } from "./person-identity";
import { fill, personName, type AdminLabels } from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";

export type RequestItem = {
  userId: string;
  profile: ProfileSummary | null;
  createdAt: Date;
};

// Fila de pedidos pendentes: Aprovar (coloca a pessoa no programa) e Recusar.
export function RequestQueue({
  requests,
  labels,
}: {
  requests: RequestItem[];
  labels: AdminLabels;
}) {
  const { pending, run } = useEarlyAccessAction(labels.failed);

  if (requests.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{labels.requestsEmpty}</p>
    );
  }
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
  return (
    <ul className="flex flex-col gap-2">
      {requests.map((item) => {
        const name = personName(item, labels);
        return (
          <li
            key={item.userId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface shadow-card p-3"
          >
            <PersonIdentity profile={item.profile} fallbackName={name} />
            <span className="flex gap-2">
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
            </span>
          </li>
        );
      })}
    </ul>
  );
}
