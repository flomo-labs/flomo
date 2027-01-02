import { getTranslations } from "next-intl/server";
import type { CurrentUser } from "@/app/_auth/session";
import { PersonLibraryCard } from "@/app/_profile/person-library-card";
import { loadPersonLibrary } from "@/app/_profile/person-library-queries";
import { SectionHeader } from "@/components/section-header";
import type { PersonLibraryItem } from "@/domain/library/person-library";
import { PREVIEW_SIZE } from "@/domain/library/library-preview";
import { PersonLibraryNotice } from "./person-library-notice";

// Prévia da biblioteca no perfil de outra pessoa: séries e filmes em seções
// separadas, cada uma com "Ver tudo" para a biblioteca dela daquele tipo.
// Fechada (por escolha, idade, perfil privado ou bloqueio) mostra só um aviso
// curto, sem dizer o motivo.
export async function PersonLibraryPreview({
  user,
  handle,
  basePath,
}: {
  user: CurrentUser;
  handle: string;
  // Endereço do perfil (`/@handle`), base do "Ver tudo".
  basePath: string;
}) {
  const t = await getTranslations("Profile");
  const [series, movies] = await Promise.all(
    (["tv", "movie"] as const).map((mediaType) =>
      loadPersonLibrary(user, { handle, mediaType, limit: PREVIEW_SIZE }),
    ),
  );
  if (!series || !movies || !series.ok || !movies.ok) {
    return (
      <p role="alert" className="text-destructive">
        {t("personLibraryUnavailable")}
      </p>
    );
  }
  if (!series.value.visible || !movies.value.visible) {
    return <PersonLibraryNotice title={t("personLibraryClosed")} />;
  }
  if (series.value.items.length === 0 && movies.value.items.length === 0) {
    return <PersonLibraryNotice title={t("personLibraryEmpty")} />;
  }
  return (
    <>
      <PreviewSection
        id="perfil-series"
        href={`${basePath}/biblioteca?tipo=series`}
        title={t("seriesSection")}
        items={series.value.items}
      />
      <PreviewSection
        id="perfil-filmes"
        href={`${basePath}/biblioteca?tipo=filmes`}
        title={t("moviesSection")}
        items={movies.value.items}
      />
    </>
  );
}

async function PreviewSection({
  id,
  href,
  title,
  items,
}: {
  id: string;
  href: string;
  title: string;
  items: PersonLibraryItem[];
}) {
  if (items.length === 0) return null;
  const t = await getTranslations("Profile");
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <SectionHeader
        id={id}
        title={title}
        href={href}
        linkLabel={t("seeAllIn", { section: title })}
      />
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6 max-sm:[&>li:nth-child(n+4)]:hidden">
        {items.map((item) => (
          <li key={item.titleId}>
            <PersonLibraryCard item={item} showStatus />
          </li>
        ))}
      </ul>
    </section>
  );
}
