import type { Metadata } from "next";
import { WhatsNewSection } from "@/app/_app-version/whats-new-section";
import { BackLink } from "@/components/back-link";
import { ContactInfo } from "@/components/contact-info";
import { HelpSearch } from "@/components/help/help-search";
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
      <HelpSearch groups={helpGroups} imageSizes={sizes} />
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
