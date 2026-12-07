import { profileInitials } from "@/app/_profile/initials";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Icon } from "@/components/icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isProvisionalHandle } from "@/contracts/profile";
import { signOut } from "@/app/_auth/actions";
import { getCurrentUser } from "@/app/_auth/session";
import { loadPendingRequestCount } from "@/app/_follow/queries";
import { getOwnProfile, profilePath } from "@/app/_profile/queries";
import { FloatingNav } from "./shell/floating-nav";
import { HeaderSearch } from "./shell/header-search";
import { HeaderNav, HeaderNavFallback } from "./shell/header-nav";
import {
  DISCOVER_ITEM,
  FOLLOWING_ITEM,
  LIBRARY_ITEM,
  profileItem,
} from "./shell/nav-items";
import { UserMenu } from "./user-menu";

export function SiteHeader() {
  return (
    <header className="border-b border-border md:pointer-events-none md:sticky md:top-2 md:z-nav md:mt-2 md:border-b-0">
      {/* Desfoque progressivo atrás das pílulas (só no desktop), com um
          degradê preto leve e contínuo por cima de todo o desfoque, que
          disfarça a borda dele. */}
      <div
        aria-hidden
        className="nav-blur-fade absolute inset-x-0 -top-2 -z-10 hidden h-14.5 bg-linear-to-b from-background/50 to-transparent backdrop-blur-sm md:block"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 -top-2 -z-10 hidden h-14.5 bg-linear-to-b from-black/30 to-transparent md:block"
      />
      <div className="page-container flex h-16 items-center justify-between gap-4 md:grid md:h-12.5 md:grid-cols-[1fr_auto_1fr]">
        <Suspense fallback={<Logo href="/" />}>
          <HomeLogo />
        </Suspense>
        <Suspense fallback={<HeaderNavFallback item={DISCOVER_ITEM} />}>
          <NavLinks />
        </Suspense>
        <div className="flex items-center gap-2 md:pointer-events-auto md:h-12.5 md:justify-self-end md:rounded-full md:border md:border-border md:bg-nav-surface md:p-1 md:shadow-elevation-1 md:backdrop-blur-md">
          <Suspense fallback={<div className="hidden h-control w-48 lg:w-64 md:block" />}>
            <HeaderSearch />
          </Suspense>
          <Link
            href="/descobrir"
            aria-label="Buscar"
            className="grid size-touch place-items-center rounded-full text-muted-foreground hover:text-foreground md:hidden [body:has([data-bottom-nav])_&]:hidden"
          >
            <Icon name="search" className="size-5" />
          </Link>
          <Suspense fallback={<div className="size-touch md:size-control-sm" />}>
            <Account />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

function Logo({ href }: { href: string }) {
  return (
    <div className="flex items-center gap-1.5 md:pointer-events-auto md:h-12.5 md:justify-self-start md:rounded-full md:border md:border-border md:bg-nav-surface md:px-4 md:shadow-elevation-1 md:backdrop-blur-md">
      <Link href={href} className="text-lg font-bold">
        Flomo
      </Link>
      <Badge variant="outline" className="text-muted-foreground">
        beta
      </Badge>
    </div>
  );
}

// O logo leva ao Seguintes para quem entrou e à landing para o visitante.
async function HomeLogo() {
  const signedIn = Boolean(await getCurrentUser());
  return <Logo href={signedIn ? FOLLOWING_ITEM.href : "/"} />;
}

// No celular os destinos ficam na navegação flutuante; aqui só no desktop.
// Seguintes e Biblioteca só existem para quem está logado.
async function NavLinks() {
  const signedIn = Boolean(await getCurrentUser());
  return (
    <HeaderNav
      items={
        signedIn
          ? [FOLLOWING_ITEM, DISCOVER_ITEM, LIBRARY_ITEM]
          : [DISCOVER_ITEM]
      }
    />
  );
}

// Navegação flutuante do celular, só para quem está logado.
export async function MobileNav() {
  const user = await getCurrentUser();
  if (!user) return null;
  const profile = await getOwnProfile(user).catch(() => null);
  const handle =
    profile && !isProvisionalHandle(profile.handle) ? profile.handle : null;
  return (
    <FloatingNav
      items={[
        FOLLOWING_ITEM,
        DISCOVER_ITEM,
        LIBRARY_ITEM,
        profileItem(handle ? profilePath(handle) : "/cadastro"),
      ]}
    />
  );
}

async function Account() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Button size="sm" render={<Link href="/entrar" />} nativeButton={false}>
        Entrar
      </Button>
    );
  }

  const t = await getTranslations("Landing");
  const tf = await getTranslations("seguidores");
  const [profile, pending] = await Promise.all([
    getOwnProfile(user).catch(() => null),
    loadPendingRequestCount(user),
  ]);
  const handle =
    profile && !isProvisionalHandle(profile.handle) ? profile.handle : null;
  return (
    <UserMenu
      label={handle ? `@${handle}` : "Minha conta"}
      initials={handle ? profileInitials(profile?.displayName, handle) : "?"}
      needsHandle={!handle}
      profileHref={handle ? profilePath(handle) : null}
      tmdbNotice={t("tmdbNotice")}
      signOut={signOut}
      pendingRequests={{
        count: pending,
        triggerAria: tf("requestsMenuAria", { count: pending }),
        itemLabel: tf("requestsMenuItem"),
        countLabel: tf("requestsMenuCount", { count: pending }),
      }}
    />
  );
}
