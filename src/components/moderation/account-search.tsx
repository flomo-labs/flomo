"use client";

import { useState, useTransition } from "react";
import { findAccountToSanction } from "@/app/_moderation/actions";
import { PersonIdentity } from "@/components/early-access/person-identity";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { SanctionAccount } from "@/domain/moderation/ports";
import { fill, type AccountLabels } from "./labels";
import { RestrictionBadge } from "./restriction-badge";

// Busca de uma conta pelo nome de usuário completo (#964). O erro aparece no
// próprio campo, junto do que foi digitado.
export function AccountSearch({
  account,
  onResult,
  onManage,
  labels,
}: {
  account: SanctionAccount | null;
  onResult: (account: SanctionAccount | null) => void;
  onManage: (account: SanctionAccount) => void;
  labels: AccountLabels;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function search() {
    const handle = value.trim();
    if (pending || !handle) return;
    startTransition(async () => {
      try {
        const result = await findAccountToSanction(handle);
        setError(result.ok ? undefined : result.error.message);
        onResult(result.ok ? result.value.account : null);
      } catch {
        setError(labels.failed);
        onResult(null);
      }
    });
  }

  const name = account ? (account.displayName ?? account.handle) : "";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            search();
          }}
        >
          <FormField
            id="account-handle"
            label={labels.searchLabel}
            invalid={Boolean(error)}
            describedBy={error ? "account-handle-error" : undefined}
            className="flex-1"
          >
            {(control) => (
              <Input
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  setError(undefined);
                }}
                placeholder={labels.searchPlaceholder}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
                {...control}
              />
            )}
          </FormField>
          <Button type="submit" size="lg" disabled={pending || !value.trim()}>
            {pending ? <Spinner /> : null}
            {labels.searchButton}
          </Button>
        </form>
        {/* Fora da linha do formulário: o botão segue alinhado ao campo. */}
        <FieldError id="account-handle-error">{error}</FieldError>
      </div>
      <div aria-live="polite">
        {account ? (
          // No celular, a pessoa numa linha e a situação com a ação na outra.
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 sm:flex-1">
              <PersonIdentity profile={account} fallbackName={account.handle} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <RestrictionBadge
                restriction={account.restriction}
                labels={labels}
              />
              <Button
                size="sm"
                variant="outline"
                aria-label={fill(labels.manageAria, { name })}
                onClick={() => onManage(account)}
              >
                {labels.manage}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
