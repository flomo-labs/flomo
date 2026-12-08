import { getTranslations } from "next-intl/server";
import { getCast } from "@/app/_catalog/gateway";
import { Poster } from "@/components/catalog/poster";
import { SectionHeader } from "@/components/section-header";
import type { CastMember } from "@/domain/catalog/types";

// Elenco do título (#108): nome, personagem e foto, numa fileira rolável.
// Vem do cache do catálogo (#105); sem elenco ou com o catálogo fora do ar, a
// seção some (não é essencial para a página).
export async function TitleCast({ titleId }: { titleId: string }) {
  const result = await getCast({ titleId }).catch(() => null);
  if (!result?.ok || result.value.length === 0) return null;
  const t = await getTranslations("Cast");

  return (
    <section className="flex flex-col gap-3" aria-labelledby="elenco">
      <SectionHeader id="elenco" title={t("title")} />
      <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
        {result.value.map((member) => (
          <CastCard key={member.personId} member={member} />
        ))}
      </ul>
    </section>
  );
}

function CastCard({ member }: { member: CastMember }) {
  return (
    <li className="flex w-24 shrink-0 flex-col gap-1">
      <Poster path={member.profilePath} size="w185" alt="" />
      <span className="text-sm leading-tight font-medium break-words">
        {member.name}
      </span>
      {member.character ? (
        <span className="text-caption leading-tight text-muted-foreground break-words">
          {member.character}
        </span>
      ) : null}
    </li>
  );
}
