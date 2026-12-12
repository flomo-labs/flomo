"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import type { ReportTargetType } from "@/contracts/report";
import { ReportDialog, type ReportLabels } from "./report-dialog";

// Denunciar conteúdo de outra pessoa (#796): botão discreto que abre o
// diálogo de denúncia.
export function ReportButton({
  labels,
  name,
  targetType,
  targetId,
}: {
  labels: ReportLabels;
  name: string;
  targetType: ReportTargetType;
  targetId: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={labels.aria.replaceAll("{name}", () => name)}
        className="text-muted-foreground"
        onClick={() => setOpen(true)}
      >
        <Icon name="flag" />
        {labels.label}
      </Button>
      <ReportDialog
        open={open}
        onOpenChange={setOpen}
        targetType={targetType}
        targetId={targetId}
        name={name}
        labels={labels}
      />
    </>
  );
}
