import type { ImportSourceId } from "@/lib/import/detect";
import { SOURCE_GUIDES } from "./import-sources";

// Passos curtos de como obter o arquivo de um serviço e formatos aceitos (#224).
export function ImportSourceGuide({ source }: { source: ImportSourceId }) {
  const guide = SOURCE_GUIDES[source];
  return (
    <div className="flex flex-col gap-3 text-sm">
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
  );
}
