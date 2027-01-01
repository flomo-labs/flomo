"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  liftUserSanction,
  loadUserSanctionHistory,
  sanctionUser,
} from "@/app/_moderation/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  MODERATION_REASON_MAX_LENGTH,
  SANCTION_KINDS,
  SUSPENSION_DAYS,
  type SanctionKind,
} from "@/contracts/moderation";
import type { SanctionHistoryItem } from "@/domain/moderation/ports";
import { daysText, fill, formatDate, type SanctionLabels } from "./labels";

type Target = { userId: string; name: string; reportId: string | null };

// Aplicar uma sanção (#801), a partir de uma denúncia ou direto na conta
// (`reportId` nulo, #964): tipo, prazo (só na suspensão) e motivo obrigatório, com o histórico da pessoa à vista para
// decidir a próxima. Banimento só aparece para `admin`; o banco confere de
// novo. Controlado por quem o usa, como o diálogo de ação.
export function SanctionDialog({
  target,
  canBan,
  onClose,
  labels,
}: {
  target: Target | null;
  canBan: boolean;
  onClose: () => void;
  labels: SanctionLabels;
}) {
  const baseId = useId();
  // Hora da abertura do diálogo: só decide se a sanção ainda vale.
  const [now] = useState(() => Date.now());
  const [kind, setKind] = useState<SanctionKind>("warn");
  const [days, setDays] = useState<number>(SUSPENSION_DAYS[1]);
  const [reason, setReason] = useState("");
  const [history, setHistory] = useState<
    SanctionHistoryItem[] | "loading" | "failed"
  >("loading");
  const [pending, startTransition] = useTransition();
  const [liftTarget, setLiftTarget] = useState<string | null>(null);
  const [liftReason, setLiftReason] = useState("");
  const userId = target?.userId ?? null;

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    loadUserSanctionHistory(userId)
      .then((rows) => alive && setHistory(rows ?? "failed"))
      .catch(() => alive && setHistory("failed"));
    return () => {
      alive = false;
    };
  }, [userId]);

  function close() {
    if (pending) return;
    setReason("");
    setLiftTarget(null);
    setLiftReason("");
    onClose();
  }

  function submit() {
    if (pending || !target || reason.trim() === "") return;
    startTransition(async () => {
      try {
        const result = await sanctionUser({
          userId: target.userId,
          kind,
          days: kind === "suspend" ? days : undefined,
          reportId: target.reportId ?? undefined,
          reason,
        });
        if (result.ok) {
          toast.success(labels.done);
          setReason("");
          onClose();
          return;
        }
        toast.error(
          (labels.errors as Record<string, string>)[result.error.code] ??
            labels.failed,
        );
        if (
          result.error.code === "ALREADY_HANDLED" ||
          result.error.code === "REPORT_NOT_FOUND"
        ) {
          setReason("");
          onClose();
        }
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  function lift(sanctionId: string) {
    if (pending || liftReason.trim() === "") return;
    startTransition(async () => {
      try {
        const result = await liftUserSanction({
          sanctionId,
          reason: liftReason,
        });
        if (result.ok) {
          toast.success(labels.liftDone);
          setLiftTarget(null);
          setLiftReason("");
          if (userId) {
            const rows = await loadUserSanctionHistory(userId);
            setHistory(rows ?? "failed");
          }
          return;
        }
        toast.error(
          (labels.errors as Record<string, string>)[result.error.code] ??
            labels.failed,
        );
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  const kinds = SANCTION_KINDS.filter((k) => k !== "ban" || canBan);
  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {fill(labels.dialogTitle, { name: target?.name ?? "" })}
          </DialogTitle>
          <DialogDescription>{labels.dialogDescription}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <section className="flex flex-col gap-2" aria-live="polite">
            <h3 className="text-sm font-medium">{labels.historyTitle}</h3>
            {history === "loading" ? (
              <p className="text-sm text-muted-foreground">
                {labels.historyLoading}
              </p>
            ) : history === "failed" ? (
              <p className="text-sm text-muted-foreground">
                {labels.historyFailed}
              </p>
            ) : history.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {labels.historyEmpty}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {history.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-1 rounded-field bg-field-fill p-3 text-sm"
                  >
                    <span className="break-words">
                      {fill(labels.historyLine, {
                        kind: labels.kinds[item.kind],
                        date: formatDate(item.startsAt),
                        reason: item.reason,
                      })}
                    </span>
                    <span className="flex flex-wrap gap-1">
                      {item.endsAt ? (
                        <Badge variant="outline">
                          {fill(labels.historyExpires, {
                            date: formatDate(item.endsAt),
                          })}
                        </Badge>
                      ) : null}
                      {item.liftedAt ? (
                        <Badge variant="secondary">
                          {labels.historyLifted}
                        </Badge>
                      ) : item.countsAsRepeat ? (
                        <Badge variant="destructive">
                          {labels.historyRepeat}
                        </Badge>
                      ) : null}
                    </span>
                    {!item.liftedAt &&
                    (item.kind !== "ban" || canBan) &&
                    (item.endsAt === null || item.endsAt.getTime() > now) ? (
                      liftTarget === item.id ? (
                        <div className="flex flex-col gap-2">
                          <FormField
                            id={`${baseId}-lift-${item.id}`}
                            label={labels.liftReasonLabel}
                            hint={labels.reasonHint}
                          >
                            {(control) => (
                              <Textarea
                                {...control}
                                value={liftReason}
                                maxLength={MODERATION_REASON_MAX_LENGTH}
                                disabled={pending}
                                onChange={(e) => setLiftReason(e.target.value)}
                              />
                            )}
                          </FormField>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              disabled={pending || liftReason.trim() === ""}
                              onClick={() => lift(item.id)}
                            >
                              {pending ? <Spinner /> : null}
                              {labels.lift}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={pending}
                              onClick={() => {
                                setLiftTarget(null);
                                setLiftReason("");
                              }}
                            >
                              {labels.cancel}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <Button
                            size="sm"
                            variant="outline"
                            aria-label={fill(labels.liftAria, {
                              date: formatDate(item.startsAt),
                            })}
                            onClick={() => setLiftTarget(item.id)}
                          >
                            {labels.lift}
                          </Button>
                        </div>
                      )
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">{labels.kindLabel}</span>
            <div className="flex flex-wrap gap-2" role="group">
              {kinds.map((k) => (
                <Button
                  key={k}
                  size="sm"
                  variant={kind === k ? "default" : "outline"}
                  aria-pressed={kind === k}
                  disabled={pending}
                  onClick={() => setKind(k)}
                >
                  {labels.kindsShort[k]}
                </Button>
              ))}
            </div>
          </div>
          {kind === "suspend" ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{labels.daysLabel}</span>
              <div className="flex flex-wrap gap-2" role="group">
                {SUSPENSION_DAYS.map((d) => (
                  <Button
                    key={d}
                    size="sm"
                    variant={days === d ? "default" : "outline"}
                    aria-pressed={days === d}
                    disabled={pending}
                    onClick={() => setDays(d)}
                  >
                    {daysText(labels, d)}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          <FormField
            id={`${baseId}-reason`}
            label={labels.reasonLabel}
            hint={labels.reasonHint}
          >
            {(control) => (
              <Textarea
                {...control}
                value={reason}
                maxLength={MODERATION_REASON_MAX_LENGTH}
                disabled={pending}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
          </FormField>
        </DialogBody>
        <DialogFooter layout="bar">
          <DialogClose render={<Button variant="outline" disabled={pending} />}>
            {labels.cancel}
          </DialogClose>
          <Button
            variant={kind === "ban" ? "destructive" : "default"}
            disabled={pending || reason.trim() === ""}
            onClick={submit}
          >
            {pending ? <Spinner /> : null}
            {labels.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
