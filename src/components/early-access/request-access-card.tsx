"use client";

import { useState } from "react";
import { toast } from "sonner";
import { requestAccess } from "@/app/_early-access/actions";
import { Button } from "@/components/ui/button";
import type { AccessRequestStatus } from "@/domain/early-access/ports";
import type { MyLabels } from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";

// Estado do pedido de acesso da própria pessoa e o botão de pedir (só quando
// ainda não pediu).
export function RequestAccessCard({
  status: initial,
  labels,
}: {
  status: AccessRequestStatus | null;
  labels: MyLabels;
}) {
  const [status, setStatus] = useState(initial);
  const { pending, run } = useEarlyAccessAction(labels.failed);

  if (status) {
    const text = {
      pending: labels.statusPending,
      approved: labels.statusApproved,
      denied: labels.statusDenied,
    }[status];
    return (
      <p className="text-sm" role="status">
        {text}
      </p>
    );
  }
  return (
    <Button
      className="self-start"
      disabled={pending}
      onClick={() =>
        run(
          () => requestAccess(),
          (value) => {
            setStatus(value.status);
            toast.success(labels.requested);
          },
        )
      }
    >
      {labels.requestButton}
    </Button>
  );
}
