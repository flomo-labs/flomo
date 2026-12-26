"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { Input } from "@/components/ui/input";
import { LIBRARY_SEARCH_MAX_LENGTH } from "@/contracts/library";

const DELAY_MS = 300;

// Campo de busca dentro de uma biblioteca: a busca vale sozinha pouco depois de
// parar de digitar (ou na hora, com Enter). `value` é o que está na URL.
export function LibrarySearch({
  value,
  onSearch,
}: {
  value: string;
  onSearch: (query: string | undefined) => void;
}) {
  const t = useTranslations("LibraryPage");
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  // A última busca que o próprio campo pediu.
  const [sent, setSent] = useState(value);
  // A URL mudou por fora (voltar, por exemplo): o campo acompanha. Quando é a
  // própria busca chegando, o que foi digitado depois fica.
  if (seen !== value) {
    setSeen(value);
    if (value !== sent) {
      setSent(value);
      setText(value);
    }
  }

  const send = useCallback(
    (typed: string) => {
      setSent(typed.trim());
      onSearch(typed.trim() || undefined);
    },
    [onSearch],
  );

  useEffect(() => {
    if (text.trim() === value) return;
    const timer = setTimeout(() => send(text), DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, value, send]);

  return (
    <form
      role="search"
      className="relative"
      onSubmit={(event) => {
        event.preventDefault();
        send(text);
        // Fecha o teclado do celular para os resultados aparecerem.
        event.currentTarget.querySelector("input")?.blur();
      }}
    >
      <Icon
        name="search"
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        variant="search"
        type="search"
        enterKeyHint="search"
        aria-label={t("searchLabel")}
        placeholder={t("searchPlaceholder")}
        value={text}
        maxLength={LIBRARY_SEARCH_MAX_LENGTH}
        onChange={(event) => setText(event.target.value)}
        className="pl-10"
      />
    </form>
  );
}
