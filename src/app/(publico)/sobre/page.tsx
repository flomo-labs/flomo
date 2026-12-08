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
        <p>
          O Flomo é um lugar para acompanhar filmes e séries, saber qual é o
          próximo episódio, avaliar o que você assistiu e trocar ideias com
          amigos. Séries e filmes ficam juntos, em uma biblioteca só.
        </p>
        <ProseSection title="O que você faz no Flomo">
          <ul>
            <li>Ver o próximo episódio de cada série, em Seguintes.</li>
            <li>
              Marcar episódios e filmes como vistos, com a data que quiser.
            </li>
            <li>Dar notas, comentar e seguir outras pessoas.</li>
            <li>
              Descobrir o que está em alta e nos cinemas e buscar qualquer
              título.
            </li>
            <li>
              Trazer o seu histórico do TV Time, Letterboxd, Suite TV e Bingers,
              sem perder o que você já tem.
            </li>
          </ul>
        </ProseSection>
        <ProseSection title="Em que fase estamos">
          <p>
            O projeto está em construção, é de uso não comercial e é aberto
            apenas a maiores de 18 anos. Veja o que vem pela frente em{" "}
            <Link href={ROADMAP_PATH}>{ROADMAP_TITLE}</Link>. Dúvidas ou
            sugestões: <ContactInfo />.
          </p>
        </ProseSection>
        <ProseSection title="Créditos">
          <p>
            Os dados e as imagens de filmes e séries vêm do{" "}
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
          <p className="rounded-field bg-surface-raised p-4 text-sm text-muted-foreground">
            This website uses TMDB and the TMDB APIs but is not endorsed,
            certified, or otherwise approved by TMDB.
          </p>
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="TMDB"
            className="w-fit"
          >
            <Image
              src="/tmdb/primary-short-blue.svg"
              alt="Logo do TMDB"
              width={95}
              height={41}
              unoptimized
            />
          </a>
        </ProseSection>
      </Prose>
    </>
  );
}
