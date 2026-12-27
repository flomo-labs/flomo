import { profileInitials } from "@/app/_profile/initials";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isProvisionalHandle } from "@/contracts/profile";
import { signOut } from "@/app/_auth/actions";
import { getCurrentUser } from "@/app/_auth/session";
import { cn } from "@/lib/utils";
import { loadStaffSections } from "@/app/_early-access/admin";
import { loadPendingRequestCount } from "@/app/_follow/queries";
import { loadNoticeSummary } from "@/app/_moderation/queries";
import { getOwnProfile, profilePath } from "@/app/_profile/queries";
import { ActivityDrawerHost } from "@/app/_activity/activity-drawer-host";
import { NotificationBellHost } from "@/app/_notifications/notification-bell-host";
import { Logo } from "./logo";
import { FloatingNav } from "./shell/floating-nav";
import { HeaderSearch } from "./shell/header-search";
import { MobileSearch } from "./shell/mobile-search";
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
    <header className="pointer-events-none sticky top-2 z-nav mt-2">
      {/* Desfoque progressivo atrás das pílulas, com um
          degradê preto leve e contínuo por cima de todo o desfoque, que
          disfarça a borda dele. */}
      <div
        aria-hidden
        className="nav-blur-fade absolute inset-x-0 -top-2 -z-10 h-14.5 bg-linear-to-b from-background/80 to-transparent md:backdrop-blur-sm"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 -top-2 -z-10 h-14.5 bg-linear-to-b from-black/30 to-transparent"
      />
      <div className="page-container flex h-12.5 items-center justify-between gap-2 min-[400px]:gap-4 md:grid md:grid-cols-[1fr_auto_1fr]">
        <Suspense fallback={<HeaderLogo href="/" />}>
          <HomeLogo />
        </Suspense>
        <Suspense fallback={<HeaderNavFallback item={DISCOVER_ITEM} />}>
          <NavLinks />
        </Suspense>
        <div className="pointer-events-auto flex h-12.5 items-center justify-self-end min-[400px]:gap-2 rounded-full border border-border nav-glass bg-nav-surface p-1 shadow-elevation-1 md:backdrop-blur-md">
          <Suspense
            fallback={
              <div className="hidden h-control w-48 lg:w-52 md:block" />
            }
          >
            <HeaderSearch />
          </Suspense>
          <Suspense
            fallback={<div className="size-control-lg md:hidden" aria-hidden />}
          >
            <MobileSearch />
          </Suspense>
          <Suspense fallback={null}>
            <ActivityDrawerHost placement="inline" />
          </Suspense>
          <Suspense fallback={null}>
            <NotificationBellHost />
          </Suspense>
          <Suspense fallback={<div className="size-control-lg" />}>
            <Account />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

// Abaixo de 400px as duas pílulas apertam os espaços. Logado, com até quatro
// botões à direita, o selo "beta" sai abaixo de 360px para tudo caber (#1017).
function HeaderLogo({
  href,
  signedIn = false,
}: {
  href: string;
  signedIn?: boolean;
}) {
  return (
    <div className="pointer-events-auto flex h-12.5 items-center gap-1.5 justify-self-start rounded-full border border-border nav-glass bg-nav-surface px-3 shadow-elevation-1 min-[400px]:px-4 md:backdrop-blur-md">
      <Link href={href}>
        <Logo />
      </Link>
      <Badge
        variant="outline"
        className={cn(
          "text-muted-foreground",
          signedIn && "max-[360px]:hidden",
        )}
      >
        beta
      </Badge>
    </div>
  );
}

// O logo leva ao Seguintes para quem entrou e à landing para o visitante.
async function HomeLogo() {
  const signedIn = Boolean(await getCurrentUser());
  return (
    <HeaderLogo
      href={signedIn ? FOLLOWING_ITEM.href : "/"}
      signedIn={signedIn}
    />
  );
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
      <Button
        size="lg"
        className="h-control-lg! px-4"
        render={<Link href="/entrar" />}
        nativeButton={false}
      >
        Entrar
      </Button>
    );
  }

  const t = await getTranslations("Landing");
  const tf = await getTranslations("seguidores");
  const tm = await getTranslations("moderacao.avisos");
  const [profile, pending, staffSections, notices] = await Promise.all([
    getOwnProfile(user).catch(() => null),
    loadPendingRequestCount(user),
    loadStaffSections().catch(() => []),
    loadNoticeSummary(user),
  ]);
  const handle =
    profile && !isProvisionalHandle(profile.handle) ? profile.handle : null;
  return (
    <UserMenu
      label={handle ? `@${handle}` : "Minha conta"}
      avatarUrl={profile?.avatarUrl}
      initials={handle ? profileInitials(profile?.displayName, handle) : "?"}
      needsHandle={!handle}
      profileHref={handle ? profilePath(handle) : null}
      adminHref={staffSections.length > 0 ? "/admin" : null}
      tmdbNotice={t("tmdbNotice")}
      signOut={signOut}
      pendingRequests={{
        count: pending,
        itemLabel: tf("requestsMenuItem"),
        countLabel: tf("requestsMenuCount", { count: pending }),
      }}
      moderationNotices={{
        total: notices.total,
        unseen: notices.unseen,
        itemLabel: tm("menuItem"),
        countLabel: tm("menuCount", { count: notices.unseen }),
      }}
    />
  );
}
