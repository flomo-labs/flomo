"use client";

import { useState } from "react";
import { toast } from "sonner";
import { reorderIdeasAction } from "@/app/_ideas/actions";
import { useEarlyAccessAction } from "@/components/early-access/use-early-access-action";
import { Button } from "@/components/ui/button";
import { IdeaActionDialog } from "./idea-action-dialog";
import type { IdeaModerationLabels } from "./labels";

// Apaga a ordem manual, depois de confirmar.
export function IdeaOrderReset({ labels }: { labels: IdeaModerationLabels }) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useEarlyAccessAction(labels.failed);
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="self-start"
        onClick={() => setOpen(true)}
      >
        {labels.resetOrder}
      </Button>
      <IdeaActionDialog
        open={open}
        title={labels.resetTitle}
        description={labels.resetDescription}
        cancelLabel={labels.cancel}
        confirmLabel={labels.resetOrder}
        pending={pending}
        onClose={() => setOpen(false)}
        onConfirm={() =>
          run(
            () => reorderIdeasAction({ ids: [] }),
            () => {
              toast.success(labels.orderSaved);
              setOpen(false);
            },
          )
        }
      />
    </>
  );
}
