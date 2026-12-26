"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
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
  // A URL mudou por fora (voltar, por exemplo): o campo acompanha.
  if (seen !== value) {
    setSeen(value);
    if (text.trim() !== value) setText(value);
  }

  useEffect(() => {
    if (text.trim() === value) return;
    const timer = setTimeout(
      () => onSearch(text.trim() || undefined),
      DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [text, value, onSearch]);

  return (
    <form
      role="search"
      className="relative"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(text.trim() || undefined);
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
