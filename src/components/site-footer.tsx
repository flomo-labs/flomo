import { ROADMAP_PATH, ROADMAP_TITLE } from "@/content/roadmap-link";
import { TextLink } from "@/components/text-link";

export const FOOTER_LINKS = [
  { href: "/sobre", label: "Sobre" },
  { href: "/ajuda", label: "Ajuda" },
  { href: ROADMAP_PATH, label: ROADMAP_TITLE },
  { href: "/privacidade", label: "Privacidade" },
  { href: "/termos", label: "Termos de uso" },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border py-6 text-sm text-muted-foreground">
      <div className="page-container flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Informações do site">
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <TextLink
                  href={link.href}
                  variant="standalone"
                  prefetch={false}
                >
                  {link.label}
                </TextLink>
              </li>
            ))}
          </ul>
        </nav>
        <p>© Flomo</p>
      </div>
    </footer>
  );
}
