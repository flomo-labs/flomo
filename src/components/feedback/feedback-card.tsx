"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { canAsk, parseMemory, snooze } from "@/lib/feedback/prompt";
import { FeedbackFields } from "./feedback-fields";
import { useFeedbackDraft } from "./use-feedback-draft";

const memoryKey = (featureKey: string) => `flomo:feedback:${featureKey}`;
// No máximo um cartão por sessão: a primeira funcionalidade que perguntou.
const SESSION_KEY = "flomo:feedback-da-sessao";

// Sem armazenamento (dados bloqueados), não pergunta: não haveria como guardar
// o "Não perguntar mais".
function mayShow(featureKey: string): boolean {
  try {
    const shown = window.sessionStorage.getItem(SESSION_KEY);
    if (shown && shown !== featureKey) return false;
    const raw = window.localStorage.getItem(memoryKey(featureKey));
    return canAsk(parseMemory(raw), Date.now());
  } catch {
    return false;
  }
}

const subscribe = () => () => {};

// Cartão inline de feedback (#646), na própria funcionalidade e depois do
// momento de valor. Nunca é modal nem bloqueia. Quem usa só o monta para quem
// tem a funcionalidade em teste e ainda não respondeu.
export function FeedbackCard({
  featureKey,
  title,
  undone = false,
}: {
  featureKey: string;
  title: string;
  undone?: boolean;
}) {
  const open = useSyncExternalStore(
    subscribe,
    () => mayShow(featureKey),
    () => false,
  );
  const [closed, setClosed] = useState(false);
  const draft = useFeedbackDraft(featureKey, "card", () => setClosed(true));
  const visible = open && !closed;

  useEffect(() => {
    if (!visible) return;
    try {
      window.sessionStorage.setItem(SESSION_KEY, featureKey);
    } catch {
      // Sem armazenamento o cartão nem aparece.
    }
  }, [visible, featureKey]);

  function remember(never: boolean) {
    try {
      const key = memoryKey(featureKey);
      const memory = parseMemory(window.localStorage.getItem(key));
      const next = never
        ? { ...memory, closed: true }
        : snooze(memory, Date.now());
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Sem armazenamento: some só até recarregar.
    }
    setClosed(true);
  }

  if (!visible) return null;
  return (
    <Card
      render={<section aria-label={title} />}
      padding="none"
      className="flex flex-col gap-4 p-5"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      <FeedbackFields featureKey={featureKey} draft={draft} undone={undone} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={!draft.canSend || draft.pending} onClick={draft.send}>
          Enviar
        </Button>
        <Button
          variant="outline"
          disabled={draft.pending}
          onClick={() => remember(false)}
        >
          Agora não
        </Button>
        <Button
          variant="ghost"
          disabled={draft.pending}
          onClick={() => remember(true)}
        >
          Não perguntar mais
        </Button>
      </div>
    </Card>
  );
}
