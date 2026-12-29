import type { Metadata } from "next";
import { WhatsNewSection } from "@/app/_app-version/whats-new-section";
import { BackLink } from "@/components/back-link";
import { ContactInfo } from "@/components/contact-info";
import { HelpItem } from "@/components/help/help-item";
import { HelpScreenshot } from "@/components/help/help-screenshot";
import { PageHeader } from "@/components/page-header";
import { TextLink } from "@/components/text-link";
import { Card } from "@/components/ui/card";
import { helpGroups } from "@/content/help";
import imageSizes from "@/content/help-images.json";
import { ROADMAP_PATH, ROADMAP_TITLE } from "@/content/roadmap-link";

export const metadata: Metadata = {
  title: "Ajuda · Flomo",
  description:
    "Respostas sobre como marcar o que você assistiu, organizar a biblioteca e cuidar da conta no Flomo.",
};

const sizes: Record<string, { width: number; height: number }> = imageSizes;

export default function AjudaPage() {
  return (
    <>
      <PageHeader back={<BackLink fallbackHref="/" />} title="Ajuda" />
      {helpGroups.map((group) => (
        <section key={group.title} className="flex flex-col gap-3">
          <h2 className="text-section-title">{group.title}</h2>
          <Card padding="none" className="divide-y divide-border">
            {group.questions.map((item) => (
              <HelpItem
                key={item.id}
                id={item.id}
                question={item.question}
                answer={item.answer}
              >
                {sizes[item.id] ? (
                  <HelpScreenshot
                    id={item.id}
                    alt={item.imageAlt}
                    {...sizes[item.id]}
                  />
                ) : null}
              </HelpItem>
            ))}
          </Card>
        </section>
      ))}
      <WhatsNewSection />
      <Card
        render={<section />}
        padding="lg"
        className="flex flex-col gap-3 leading-relaxed"
      >
        <h2 className="text-lg font-semibold">Não achou o que procurava?</h2>
        <p>
          Para relatar um erro ou tirar uma dúvida, escreva para <ContactInfo />
          . Ideias novas e o que vem por aí estão em{" "}
          <TextLink href={ROADMAP_PATH}>{ROADMAP_TITLE}</TextLink>.
        </p>
      </Card>
    </>
  );
}
