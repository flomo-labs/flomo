import { Icon } from "@/components/icon";
import { TextLink } from "@/components/text-link";
import type { HelpText } from "@/content/help";

// Pergunta da Ajuda em sanfona, com o `details` do navegador (abre sem
// JavaScript, por teclado e leitor de tela, e a busca da página acha o texto).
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
    <details id={id} className="group scroll-mt-24 px-5">
      <summary className="flex min-h-touch cursor-pointer list-none items-center justify-between gap-3 py-3 font-medium outline-none focus-visible:underline [&::-webkit-details-marker]:hidden">
        {question}
        <Icon
          name="chevronForward"
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
        />
      </summary>
      <div className="flex flex-col gap-4 pb-5">
        <p className="leading-relaxed text-muted-foreground">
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
      </div>
    </details>
  );
}
