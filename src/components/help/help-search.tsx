"use client";

import { useState } from "react";
import { HelpItem } from "@/components/help/help-item";
import { HelpScreenshot } from "@/components/help/help-screenshot";
import { Icon } from "@/components/icon";
import { ListSection } from "@/components/list-section";
import { Input } from "@/components/ui/input";
import { ListGroup } from "@/components/ui/list-group";
import { filterHelp, type HelpGroup } from "@/content/help";

// Busca e grupos da Ajuda. Sem JavaScript a lista inteira continua na tela.
export function HelpSearch({
  groups,
  imageSizes,
}: {
  groups: readonly HelpGroup[];
  imageSizes: Record<string, { width: number; height: number }>;
}) {
  const [query, setQuery] = useState("");
  const shown = filterHelp(groups, query);
  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Icon
          name="search"
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          variant="search"
          type="search"
          aria-label="Buscar na ajuda"
          placeholder="Buscar na ajuda"
          value={query}
          maxLength={80}
          onChange={(e) => setQuery(e.target.value)}
          className="h-control-lg pl-10"
        />
      </div>
      <p role="status" className="sr-only">
        {query.trim() && shown.length === 0
          ? "Nenhuma pergunta encontrada."
          : ""}
      </p>
      {shown.length === 0 ? (
        <p aria-hidden className="px-4 text-muted-foreground">
          Nenhuma pergunta encontrada.
        </p>
      ) : (
        <div className="md:columns-2 md:gap-6">
          {shown.map((group) => (
            <ListSection
              key={group.title}
              title={group.title}
              className="mb-4 break-inside-avoid"
            >
              <ListGroup>
                {group.questions.map((item) => (
                  <HelpItem
                    key={item.id}
                    id={item.id}
                    question={item.question}
                    answer={item.answer}
                  >
                    {imageSizes[item.id] ? (
                      <HelpScreenshot
                        id={item.id}
                        alt={item.imageAlt}
                        {...imageSizes[item.id]}
                      />
                    ) : null}
                  </HelpItem>
                ))}
              </ListGroup>
            </ListSection>
          ))}
        </div>
      )}
    </div>
  );
}
