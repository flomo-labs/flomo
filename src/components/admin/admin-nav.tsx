"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

// Menu da administração: só as seções que o cargo permite (a lista vem do
// servidor). Lateral no desktop, linha com rolagem no celular.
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
      <ul className="flex gap-2 overflow-x-auto md:flex-col md:gap-1">
        {sections.map((section) => {
          const active = pathname === section.href;
          return (
            <li key={section.href}>
              <Link
                href={section.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-touch items-center rounded-field px-3 py-2 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground md:min-h-0",
                  active && "bg-muted font-medium text-foreground",
                )}
              >
                {section.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
