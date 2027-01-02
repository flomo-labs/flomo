import { DisclosureItem } from "@/components/ui/disclosure-item";
import { TextLink } from "@/components/text-link";
import type { HelpText } from "@/content/help";

// Pergunta da Ajuda: a resposta abre na própria linha.
export function HelpItem({
  id,
  question,
  answer,
  children,
}: {
  id: string;
  question: string;
  answer: readonly HelpText[];
  children?: React.ReactNode;
}) {
  return (
    <DisclosureItem id={id} title={question} className="scroll-mt-24">
      <p className="leading-relaxed">
        {answer.map((part, index) =>
          typeof part === "string" ? (
            part
          ) : (
            <TextLink key={index} href={part.href} prefetch={false}>
              {part.label}
            </TextLink>
          ),
        )}
      </p>
      {children}
    </DisclosureItem>
  );
}
