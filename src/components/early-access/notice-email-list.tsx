"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  sendNoticeEmailBatch,
  sendNoticeEmailTest,
} from "@/app/_notice-emails/actions";
import type { NoticeEmailItem } from "@/app/_notice-emails/queries";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Spinner } from "@/components/ui/spinner";
import { ok } from "@/domain/result";
import { fill, type AdminLabels } from "./labels";
import { SendNoticeDialog } from "./send-notice-dialog";
import { useEarlyAccessAction } from "./use-early-access-action";

// Envia lote a lote até não faltar ninguém. Para no primeiro lote com falha ou
// sem envio, para não insistir num provedor que está recusando.
async function sendToAll(noticeId: string) {
  let sent = 0;
  for (;;) {
    const result = await sendNoticeEmailBatch({ noticeId });
    if (!result.ok) return result;
    sent += result.value.sent;
    const { failed, remaining } = result.value;
    if (remaining === 0 || failed > 0 || result.value.sent === 0) {
      return ok({ sent, remaining });
    }
  }
}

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
      ({ sent, remaining }) => {
        if (remaining === 0) {
          toast.success(fill(labels.noticeSent, { sent }));
        } else {
          toast.error(fill(labels.noticeStopped, { sent, remaining }));
        }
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
        item={confirming}
        onClose={() => setConfirming(null)}
        onConfirm={send}
        labels={labels}
      />
    </>
  );
}
