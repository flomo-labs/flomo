"use client";

import { SegmentedControl } from "@/components/segmented-control";
import type { ImportSourceId } from "@/lib/import/detect";
import { SOURCE_GUIDES, SOURCE_LABELS } from "./import-sources";

// Escolha da origem (TV Time, Letterboxd, Suite TV ou Bingers) com os passos
// curtos de como obter o arquivo e os formatos aceitos (#224).
export function ImportSourcePicker({
  value,
  onChange,
}: {
  value: ImportSourceId;
  onChange: (value: ImportSourceId) => void;
}) {
  const guide = SOURCE_GUIDES[value];
  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        ariaLabel="De onde vem o arquivo"
        value={value}
        onChange={onChange}
        options={[
          { value: "tvtime", label: SOURCE_LABELS.tvtime },
          { value: "letterboxd", label: SOURCE_LABELS.letterboxd },
          { value: "suitetv", label: SOURCE_LABELS.suitetv },
          { value: "bingers", label: SOURCE_LABELS.bingers },
        ]}
      />
      <div className="flex flex-col gap-3 text-sm">
        <p className="text-muted-foreground">{guide.intro}</p>
        <div className="flex flex-col gap-1">
          <h3 className="font-medium">Como obter o arquivo</h3>
          <ol className="list-decimal pl-5 text-muted-foreground">
            {guide.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {guide.link ? (
            <a
              href={guide.link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="w-fit text-accent-text underline underline-offset-4"
            >
              {guide.link.label}
            </a>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="font-medium">Formatos aceitos</h3>
          <ul className="list-disc pl-5 text-muted-foreground">
            {guide.accepts.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        {guide.privacy ? (
          <p className="text-muted-foreground">{guide.privacy}</p>
        ) : null}
      </div>
    </div>
  );
}
