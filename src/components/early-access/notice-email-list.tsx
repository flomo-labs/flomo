"use client";

import { useState } from "react";
import { toast } from "sonner";
import { sendNoticeEmailTest } from "@/app/_notice-emails/actions";
import type { NoticeEmailItem } from "@/app/_notice-emails/queries";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Spinner } from "@/components/ui/spinner";
import { fill, type AdminLabels } from "./labels";
import { SendNoticeDialog } from "./send-notice-dialog";
import { sendToAll, sentMessage } from "./send-to-all";
import { useEarlyAccessAction } from "./use-early-access-action";

// Avisos que têm e-mail: quantas contas faltam, teste só para quem está na tela
// e envio a todos, com confirmação.
export function NoticeEmailList({
  items,
  labels,
}: {
  items: NoticeEmailItem[];
  labels: AdminLabels;
}) {
  const { pending, run } = useEarlyAccessAction(labels.failed);
  const [confirming, setConfirming] = useState<NoticeEmailItem | null>(null);
  const [sending, setSending] = useState<string | null>(null);

  const columns: DataTableColumn<NoticeEmailItem>[] = [
    {
      id: "notice",
      header: labels.noticeColumn,
      primary: true,
      sortValue: (n) => n.title,
      cell: (n) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-medium break-words">{n.title}</span>
          {n.released ? null : (
            <span className="text-sm font-normal text-muted-foreground">
              {labels.noticeNotReleased}
            </span>
          )}
        </span>
      ),
    },
    {
      id: "pending",
      header: labels.noticePendingColumn,
      sortValue: (n) => n.pending,
      cell: (n) => n.pending,
    },
  ];

  function test(item: NoticeEmailItem) {
    run(
      () => sendNoticeEmailTest({ noticeId: item.id }),
      ({ sent }) => {
        if (sent > 0) toast.success(labels.noticeTestSent);
        else toast.error(labels.noticeTestNothing);
      },
    );
  }

  function send(item: NoticeEmailItem) {
    setConfirming(null);
    setSending(item.id);
    run(
      async () => {
        try {
          return await sendToAll(item.id);
        } finally {
          setSending(null);
        }
      },
      (result) => {
        const { complete, text } = sentMessage(result, labels);
        if (complete) toast.success(text);
        else toast.error(text);
      },
    );
  }

  return (
    <>
      <DataTable
        columns={columns}
        rows={items}
        getRowKey={(n) => n.id}
        caption={labels.noticeEmailsTitle}
        actionsHeader={labels.noticeActionsColumn}
        empty={labels.noticeEmailsEmpty}
        actions={(item) => (
          <span className="flex flex-wrap justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={pending || item.pending === 0}
              aria-label={fill(labels.noticeTestAria, { name: item.title })}
              onClick={() => test(item)}
            >
              {labels.noticeTest}
            </Button>
            <Button
              size="sm"
              disabled={pending || item.pending === 0 || !item.released}
              aria-label={fill(labels.noticeSendAria, { name: item.title })}
              onClick={() => setConfirming(item)}
            >
              {sending === item.id ? <Spinner /> : null}
              {labels.noticeSend}
            </Button>
          </span>
        )}
      />
      <SendNoticeDialog
        open={confirming !== null}
        title={labels.noticeConfirmTitle}
        description={
          confirming
            ? fill(labels.noticeConfirmDescription, {
                name: confirming.title,
                count: confirming.pending,
              })
            : ""
        }
        confirmLabel={labels.noticeConfirm}
        cancelLabel={labels.noticeCancel}
        onClose={() => setConfirming(null)}
        onConfirm={() => confirming && send(confirming)}
      />
    </>
  );
}
