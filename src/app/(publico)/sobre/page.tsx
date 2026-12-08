import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import Image from "next/image";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { ContactInfo } from "@/components/contact-info";
import { Prose, ProseSection } from "@/components/prose";
import { ROADMAP_PATH, ROADMAP_TITLE } from "@/content/roadmap-link";

export const metadata: Metadata = {
  title: "Sobre · Flomo",
  description: "O que é o Flomo e de onde vêm os dados de filmes e séries.",
};

export default function SobrePage() {
  return (
    <>
      <Prose>
        <PageHeader
          back={<BackLink fallbackHref="/" />}
          title="Sobre o Flomo"
        />
        <p className="text-lg">
          Qual era mesmo o próximo episódio? O Flomo guarda isso por você.
          Séries e filmes ficam juntos num só lugar, e você vê de relance o que
          assistir em seguida.
        </p>
        <ProseSection title="Para quem gosta de ver e de conversar sobre o que viu">
          <p>
            Marque o que você assistiu, na data que quiser, e acompanhe cada
            série episódio por episódio. Dê notas, escreva o que achou e siga
            amigos para ver o que eles andam assistindo. Quando bater a dúvida
            do que ver, o Descobrir mostra o que está em alta e o que está nos
            cinemas.
          </p>
        </ProseSection>
        <ProseSection title="Já usa outro app?">
          <p>
            Traga o seu histórico do TV Time, Letterboxd, Suite TV ou Bingers. O
            Flomo só acrescenta e completa o que você já tem, e você pode
            desfazer a importação se não gostar do resultado.
          </p>
        </ProseSection>
        <ProseSection title="Ainda estamos construindo">
          <p>
            O Flomo é um projeto novo, gratuito e feito para maiores de 18 anos.
            Ele melhora a cada semana, e dá para ver o que vem a seguir em{" "}
            <Link href={ROADMAP_PATH}>{ROADMAP_TITLE}</Link>. Tem uma ideia,
            achou um problema ou só quer dizer oi? Escreva para <ContactInfo />.
          </p>
        </ProseSection>
        <ProseSection title="Créditos">
          <p>
            As informações e as imagens de filmes e séries vêm do{" "}
            <a
              href="https://www.themoviedb.org/"
              target="_blank"
              rel="noopener noreferrer"
            >
              TMDB
            </a>
            . Outros serviços que fazem o Flomo funcionar estão na{" "}
            <Link href="/privacidade">política de privacidade</Link>.
          </p>
          <div className="flex flex-col gap-4 rounded-field bg-surface-raised p-4 sm:flex-row sm:items-center">
            <a
              href="https://www.themoviedb.org/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TMDB"
              className="shrink-0"
            >
              <Image
                src="/tmdb/primary-short-blue.svg"
                alt="Logo do TMDB"
                width={95}
                height={41}
                unoptimized
              />
            </a>
            <p className="text-sm text-muted-foreground">
              This website uses TMDB and the TMDB APIs but is not endorsed,
              certified, or otherwise approved by TMDB.
            </p>
          </div>
        </ProseSection>
      </Prose>
    </>
  );
}
