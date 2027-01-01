"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListGroup } from "@/components/ui/list-group";
import { ListRow } from "@/components/ui/list-row";
import { cn } from "@/lib/utils";

// Menu da administração: só as seções que o cargo permite (a lista vem do
// servidor). Mesmo desenho do `SettingsNav`: lista de linhas com seta no
// celular (só aparece em /admin) e coluna lateral sem cartão no desktop.
export function AdminNav({
  sections,
  className,
}: {
  sections: { href: string; label: string }[];
  className?: string;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Seções da administração" className={className}>
      <ListGroup
        render={<ul />}
        className="md:flex md:flex-col md:gap-1 md:[&>*+*]:before:hidden md:overflow-visible md:rounded-none md:bg-transparent md:shadow-none"
      >
        {sections.map((section) => {
          const active = pathname === section.href;
          return (
            <li key={section.href}>
              <ListRow
                render={<Link href={section.href} />}
                aria-current={active ? "page" : undefined}
                title={section.label}
                chevron
                titleClassName={active ? "md:font-medium" : "md:font-normal"}
                chevronClassName="md:hidden"
                className={cn(
                  "md:min-h-0 md:rounded-field md:px-3 md:py-2 md:text-sm md:text-muted-foreground md:hover:text-foreground",
                  active && "md:bg-muted md:text-foreground",
                )}
              />
            </li>
          );
        })}
      </ListGroup>
    </nav>
  );
}
