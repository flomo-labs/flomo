"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { isNavItemActive, profileItem } from "@/components/shell/nav-items";
import { ROADMAP_PATH } from "@/content/roadmap-link";
import { NotificationDot } from "@/components/notification-dot";
import { RoadmapMenuItem } from "@/components/roadmap-menu-item";
import { SiteInfoMenuItems } from "@/components/site-info-menu-items";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Itens com 44px de altura no celular (toque), a linha inteira clicável: o
// menu não tem folga nas bordas e os itens não têm cantos.
const ITEM = "max-md:min-h-touch max-md:rounded-none max-md:px-4";

export type PendingRequestsIndicator = {
  count: number;
  // Nome acessível do botão da foto (já com a contagem) e rótulos do item.
  triggerAria: string;
  itemLabel: string;
  countLabel: string;
};

export type ModerationNoticesIndicator = {
  // Avisos da moderação (#799): `total` decide se o item existe e `unseen` o
  // ponto e o selo.
  total: number;
  unseen: number;
  triggerAria: string;
  itemLabel: string;
  countLabel: string;
};

// Contagem curta no selo do item; o texto completo vai no `sr-only`.
const MAX_BADGE = 99;

// Nome de usuário ao lado da foto: até 10 caracteres (sem o "@"), o resto vira
// reticências (#627).
const MAX_TRIGGER_NAME = 10;

function triggerName(label: string): string {
  const chars = Array.from(label.replace(/^@/, ""));
  return chars.length > MAX_TRIGGER_NAME
    ? `${chars.slice(0, MAX_TRIGGER_NAME).join("")}…`
    : chars.join("");
}

// `signOut` é a Server Action de `app/_auth/actions`, passada pelo servidor.
export function UserMenu({
  label,
  initials,
  avatarUrl,
  needsHandle,
  profileHref,
  adminHref,
  tmdbNotice,
  signOut,
  pendingRequests,
  moderationNotices,
}: {
  label: string;
  initials: string;
  avatarUrl?: string | null;
  needsHandle: boolean;
  profileHref: string | null;
  // Atalho para a administração, só para quem tem ao menos uma seção.
  adminHref: string | null;
  tmdbNotice: string;
  signOut: () => Promise<void>;
  // Solicitações de seguir pendentes (#353): ponto na foto e item no menu,
  // que leva à seção de solicitações do próprio perfil.
  pendingRequests: PendingRequestsIndicator;
  moderationNotices: ModerationNoticesIndicator;
}) {
  const hasPending = pendingRequests.count > 0 && profileHref !== null;
  const hasNewNotices = moderationNotices.unseen > 0;
  const hasDot = hasPending || hasNewNotices;
  // Destaque de item ativo só na página do próprio perfil (sem as
  // Configurações, que a aba Perfil do celular também cobre).
  const pathname = usePathname();
  const onProfile =
    profileHref !== null &&
    isNavItemActive(
      { ...profileItem(profileHref), prefixes: undefined },
      pathname,
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={
          hasPending
            ? pendingRequests.triggerAria
            : hasNewNotices
              ? moderationNotices.triggerAria
              : "Menu da conta"
        }
        className={cn(
          "relative grid size-control-lg place-items-center rounded-full outline-none transition-colors duration-fast after:absolute after:-inset-1 after:rounded-full focus-visible:ring-3 focus-visible:ring-ring/50 md:flex md:h-control-lg md:w-auto md:items-center md:gap-2",
          profileHref && "lg:pl-3.5",
          onProfile
            ? "bg-nav-active text-accent-text"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {/* Nome de usuário à esquerda da foto, só de lg em diante (#627). */}
        {profileHref ? (
          <span
            className={cn(
              "hidden text-sm lg:inline",
              onProfile ? "font-semibold" : "font-medium",
            )}
          >
            {triggerName(label)}
          </span>
        ) : null}
        <span className="relative">
          <UserAvatar
            avatarUrl={avatarUrl}
            initials={initials}
            className="size-control-lg!"
          />
          {hasDot ? <NotificationDot /> : null}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-72 max-w-[calc(100vw-1rem)] max-md:p-0 md:w-auto md:min-w-44"
      >
        {needsHandle ? (
          <DropdownMenuItem render={<Link href="/cadastro" />} className={ITEM}>
            Escolher nome de usuário
          </DropdownMenuItem>
        ) : null}
        {profileHref ? (
          <DropdownMenuItem
            render={<Link href={profileHref} />}
            aria-current={onProfile ? "page" : undefined}
            className={cn(ITEM, onProfile && "bg-nav-active text-accent-text")}
          >
            Meu perfil
          </DropdownMenuItem>
        ) : null}
        {hasPending && profileHref ? (
          <DropdownMenuItem
            render={<Link href={`${profileHref}#solicitacoes`} />}
            className={ITEM}
          >
            {pendingRequests.itemLabel}
            <Badge className="ml-auto">
              {pendingRequests.count > MAX_BADGE
                ? `${MAX_BADGE}+`
                : pendingRequests.count}
              <span className="sr-only"> ({pendingRequests.countLabel})</span>
            </Badge>
          </DropdownMenuItem>
        ) : null}
        {moderationNotices.total > 0 ? (
          <DropdownMenuItem
            render={<Link href="/avisos-da-moderacao" />}
            className={ITEM}
          >
            {moderationNotices.itemLabel}
            {hasNewNotices ? (
              <Badge className="ml-auto">
                {moderationNotices.unseen > MAX_BADGE
                  ? `${MAX_BADGE}+`
                  : moderationNotices.unseen}
                <span className="sr-only">
                  {" "}
                  ({moderationNotices.countLabel})
                </span>
              </Badge>
            ) : null}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem
          render={<Link href="/configuracoes" />}
          className={ITEM}
        >
          Configurações
        </DropdownMenuItem>
        {adminHref ? (
          <DropdownMenuItem render={<Link href={adminHref} />} className={ITEM}>
            Administração
          </DropdownMenuItem>
        ) : null}
        <RoadmapMenuItem className={ITEM} />
        <form action={signOut}>
          <DropdownMenuItem
            nativeButton
            render={<button type="submit" />}
            className={`${ITEM} w-full text-left text-destructive focus:text-destructive data-highlighted:text-destructive`}
          >
            Sair
          </DropdownMenuItem>
        </form>
        {/* Sem rodapé no celular logado: os links e o aviso do TMDB vêm para cá. */}
        <SiteInfoMenuItems
          tmdbNotice={tmdbNotice}
          className="md:hidden"
          omitHref={ROADMAP_PATH}
          leadingSeparator
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
