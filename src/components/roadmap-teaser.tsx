import { Icon } from "@/components/icon";
import { RoadmapNewBadge } from "@/components/roadmap-new-badge";
import { SectionTitleLink } from "@/components/section-title-link";
import { ROADMAP_PATH, ROADMAP_TITLE } from "@/content/roadmap-link";

// Cartão do roadmap (#250), no fim de Descobrir e do Perfil no celular: tracejado
// e sem preenchimento, para ser uma curiosidade e não competir com as listas.
// Com o selo "Novo" enquanto há novidade não vista.
export function RoadmapTeaser() {
  return (
    <section
      aria-label={ROADMAP_TITLE}
      className="flex items-center gap-3 rounded-card border border-dashed border-border px-4 py-3"
    >
      <Icon name="sparkles" className="size-5 shrink-0 text-accent-text" />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
          <SectionTitleLink
            href={ROADMAP_PATH}
            ariaLabel={`Ver tudo em ${ROADMAP_TITLE}`}
          >
            {ROADMAP_TITLE}
          </SectionTitleLink>
          <RoadmapNewBadge />
        </p>
        <p className="text-sm text-muted-foreground">
          Veja o que estamos preparando e o que já está pronto.
        </p>
      </div>
    </section>
  );
}
