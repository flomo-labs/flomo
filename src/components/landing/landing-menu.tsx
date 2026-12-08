"use client";

import { SiteInfoMenuItems } from "@/components/site-info-menu-items";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Menu "···" da landing: leva os links do rodapé, que a landing não tem, e o
// aviso exigido pelos Termos do TMDB (seção 3), inteiro.
export function LandingMenu({
  label,
  tmdbNotice,
}: {
  label: string;
  tmdbNotice: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label}
        render={
          <Button
            variant="outline"
            size="icon"
            className="rounded-full text-base leading-none font-bold tracking-widest"
          />
        }
      >
        ···
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="landing-menu w-62 p-1.5"
      >
        <SiteInfoMenuItems tmdbNotice={tmdbNotice} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
