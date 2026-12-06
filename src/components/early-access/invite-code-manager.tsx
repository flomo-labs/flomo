"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  createInviteCode,
  deactivateInviteCode,
} from "@/app/_early-access/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fill, type AdminLabels } from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";

export type InviteCodeItem = {
  id: string;
  maxUses: number;
  usedCount: number;
  expiresAt: Date | null;
  active: boolean;
  // Calculado no servidor (relógio da requisição).
  expired: boolean;
  createdAt: Date;
};

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(date);

// "AAAA BBBB CCCC": o código aparece em grupos de 4.
const groupCode = (code: string) => code.match(/.{1,4}/g)?.join(" ") ?? code;

// Criar, ver e desativar códigos de convite. O texto do código só existe na
// resposta da criação: fica na tela até a pessoa fechar ou recarregar.
export function InviteCodeManager({
  codes,
  labels,
}: {
  codes: InviteCodeItem[];
  labels: AdminLabels;
}) {
  const [maxUses, setMaxUses] = useState("1");
  const [expires, setExpires] = useState("");
  const [newCode, setNewCode] = useState<string | null>(null);
  const { pending, run } = useEarlyAccessAction(labels.failed);

  function create() {
    const uses = Number(maxUses);
    // Validade até o fim do dia escolhido, no horário do navegador.
    const expiresAt = expires
      ? new Date(`${expires}T23:59:59`).toISOString()
      : undefined;
    run(
      () => createInviteCode({ maxUses: uses, expiresAt }),
      (value) => {
        setNewCode(value.code);
        toast.success(labels.codeCreated);
      },
      (code) => {
        if (code !== "INVALID_INPUT") return false;
        toast.error(labels.invalidCodeInput);
        return true;
      },
    );
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(labels.copied);
    } catch {
      toast.error(labels.failed);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="code-max-uses">{labels.maxUsesLabel}</Label>
          <Input
            id="code-max-uses"
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
            value={maxUses}
            onChange={(event) => setMaxUses(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="code-expires">{labels.expiresLabel}</Label>
          <Input
            id="code-expires"
            type="date"
            value={expires}
            onChange={(event) => setExpires(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={pending}>
          {labels.createCode}
        </Button>
      </form>

      {newCode ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-muted/50 p-3"
        >
          <span className="flex flex-col">
            <span className="text-xs text-muted-foreground">
              {labels.newCodeLabel}
            </span>
            <code className="text-lg font-semibold tracking-wider">
              {groupCode(newCode)}
            </code>
          </span>
          <span className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => copy(newCode)}>
              {labels.copy}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setNewCode(null)}
            >
              {labels.close}
            </Button>
          </span>
        </div>
      ) : null}

      {codes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{labels.codesEmpty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {codes.map((code) => {
            const status = !code.active
              ? labels.inactive
              : code.expired
                ? labels.expired
                : labels.active;
            return (
              <li
                key={code.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface shadow-card p-3"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium">
                    {status} ·{" "}
                    {fill(labels.uses, {
                      used: code.usedCount,
                      max: code.maxUses,
                    })}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {code.expiresAt
                      ? fill(labels.expiresAt, {
                          date: formatDate(code.expiresAt),
                        })
                      : labels.noExpiry}
                  </span>
                </span>
                {code.active ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    aria-label={fill(labels.deactivateAria, {
                      date: formatDate(code.createdAt),
                    })}
                    onClick={() =>
                      run(
                        () => deactivateInviteCode({ codeId: code.id }),
                        () => toast.success(labels.deactivated),
                      )
                    }
                  >
                    {labels.deactivate}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
