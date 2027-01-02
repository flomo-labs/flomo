"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { BackLink } from "@/components/back-link";
import type { PersonLibraryItem } from "@/domain/library/person-library";
import { LibraryScreen } from "../_library/library-screen";
import type { InitialLibraryContent } from "../_library/use-library-content";
import { loadPersonLibraryContent } from "./person-library-actions";
import { PersonLibraryCard } from "./person-library-card";
import { PersonLibraryRow } from "./person-library-row";
import {
  PERSON_LIBRARY_VIEWS,
  parsePersonLibraryFilters,
  personLibraryHref,
} from "./person-library-view";
import { PersonLibraryNotice } from "./person-library-notice";

// Biblioteca de outra pessoa, com a mesma tela e os mesmos componentes da
// própria. Se o acesso fechar no meio da rolagem, fica só o aviso, sem o motivo.
export function PersonLibraryBrowser({
  initial,
  handle,
  name,
  profileHref,
}: {
  initial: InitialLibraryContent<PersonLibraryItem>;
  handle: string;
  name: string;
  profileHref: string;
}) {
  const t = useTranslations("Profile");
  const params = useSearchParams();
  const base = `${profileHref}/biblioteca`;
  const filters = parsePersonLibraryFilters({
    tipo: params.get("tipo"),
    visao: params.get("visao"),
    situacao: params.get("situacao"),
    q: params.get("q"),
  });

  return (
    <div className="flex flex-col gap-6">
      <LibraryScreen<PersonLibraryItem>
        filters={filters}
        initial={initial}
        href={(next) => personLibraryHref(base, next)}
        load={(request) => loadPersonLibraryContent(handle, request)}
        title={t("personLibraryTitle", { name })}
        back={<BackLink fallbackHref={profileHref} />}
        views={PERSON_LIBRARY_VIEWS}
        ownsHref={(href) => href === base || href.startsWith(`${base}?`)}
        renderCard={(item, mixed) => (
          <PersonLibraryCard item={item} showStatus={mixed} />
        )}
        renderRow={(item) => <PersonLibraryRow item={item} />}
        renderEmpty={() => (
          <PersonLibraryNotice title={t("personLibraryEmpty")} />
        )}
        closed={<PersonLibraryNotice title={t("personLibraryClosed")} />}
      />
    </div>
  );
}
