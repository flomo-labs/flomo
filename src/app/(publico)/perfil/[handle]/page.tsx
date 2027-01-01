import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense, type CSSProperties } from "react";
import { requireUser } from "@/app/_auth/session";
import { loadHasBlocked } from "@/app/_block/queries";
import { loadHasMuted } from "@/app/_mute/queries";
import { followButtonLabels } from "@/app/_follow/labels";
import {
  loadFollowCounts,
  loadFollowRequests,
  loadFollowStatus,
  loadFollowsMe,
} from "@/app/_follow/queries";
import { LibraryPreview } from "@/app/_profile/library-preview";
import { PersonLibraryPreview } from "@/app/_profile/person-library-preview";
import { loadProfilePage, profilePath } from "@/app/_profile/queries";
import { currentRewatchSeason } from "@/app/_recap/season";
import { FollowCounts } from "@/components/follow/follow-counts";
import { FollowButton } from "@/components/follow/follow-button";
import { FollowRequests } from "@/components/follow/follow-requests";
import { RewatchProfileRow } from "@/components/rewatch/entry/rewatch-profile-row";
import { RoadmapTeaser } from "@/components/roadmap-teaser";
import { ScrollHintRow } from "@/components/scroll-hint-row";
import { LoadingRegion } from "@/components/loading/loading-region";
import { PosterGridSkeleton } from "@/components/loading/poster-grid-skeleton";
import { ProfileSkeleton } from "@/components/loading/profile-skeleton";
import { reportLabels } from "@/app/_report/labels";
import { MedalRow } from "@/components/profile/medal-row";
import { FollowsYouBadge } from "@/components/follow/follows-you-badge";
import { NoticeHost } from "@/app/_notices/notice-host";
import { shownMedals } from "@/app/_profile/medals";
import { ProfileActionsMenu } from "@/components/profile/profile-actions-menu";
import { SocialLinks } from "@/components/profile/social-links";
import { UserAvatar } from "@/components/profile/user-avatar";
import { socialLinkUrl, socialNetworkLabel } from "@/contracts/profile";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/icon";
import { IconButton } from "@/components/ui/icon-button";
import type { ProfileStats } from "@/domain/profile/ports";
import {
  watchedTime,
  type WatchedTimePart,
} from "@/domain/profile/profile-page";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// O título não cita o nome: o perfil pode ser privado, e o metadata sai antes
// da checagem de visibilidade.
export const metadata: Metadata = {
  title: "Perfil · Flomo",
  robots: { index: false },
};

// Tamanho (em letras) da maior palavra do nome, para ajustar a fonte.
function longestWord(name: string): number {
  return Math.max(1, ...name.split(/\s+/).map((w) => Array.from(w).length));
}

// Perfil em /@handle (reescrito para cá em next.config.ts). Só para quem
// entrou; de perfil privado de outra pessoa, só nome, handle e foto.
export default function ProfilePage({ params }: PageProps<"/perfil/[handle]">) {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <ProfileSkeleton />
        </LoadingRegion>
      }
    >
      <ProfileContent params={params} />
    </Suspense>
  );
}

async function ProfileContent({
  params,
}: Pick<PageProps<"/perfil/[handle]">, "params">) {
  const { handle } = await params;
  // O Next já decodifica o parâmetro; nenhum handle válido tem `%`.
  const raw = handle;
  const user = await requireUser(profilePath(raw));
  const result = await loadProfilePage(user, raw);
  if (!result.ok) notFound();
  const { profile, stats, socialLinks, medals, isOwn } = result.value;
  const t = await getTranslations("Profile");
  const tf = await getTranslations("seguidores");
  const tb = await getTranslations("bloqueios");
  const tr = await getTranslations("Report");
  const tm = await getTranslations("silenciados");
  const tw = await getTranslations("Rewatch");
  const season = isOwn ? currentRewatchSeason() : null;
  const name = profile.displayName ?? `@${profile.handle}`;
  // Valor fora do formato (não deveria ocorrer) é ignorado, nunca vira link.
  const socialItems = socialLinks.flatMap((link) => {
    const href = socialLinkUrl(link);
    const label = socialNetworkLabel(link.network);
    if (!href || !label) return [];
    return [
      {
        network: link.network,
        href,
        label,
        ariaLabel: t("socialLinkLabel", {
          network: label,
          username: link.username,
        }),
      },
    ];
  });
  // Quem bloqueou vê só nome e handle da pessoa (o cartão já vem sem bio nem
  // números); no lugar de Seguir, o botão Desbloquear. Perfil próprio não tem
  // Bloquear nem Seguir.
  const format = new Intl.NumberFormat("pt-BR");
  const [counts, followStatus, followsMe, requests, isBlocked, isMuted] =
    await Promise.all([
      loadFollowCounts(user, profile.id),
      isOwn ? null : loadFollowStatus(user, profile.id),
      isOwn ? false : loadFollowsMe(user, profile.id),
      isOwn ? loadFollowRequests(user) : [],
      isOwn ? false : loadHasBlocked(user, profile.id),
      isOwn ? false : loadHasMuted(user, profile.id),
    ]);
  const menuLabels = {
    menuAria: tb("menuAria", { name: "{name}" }),
    block: tb("block"),
    unblock: tb("unblock"),
    confirmTitle: tb("confirmTitle", { name: "{name}" }),
    confirmDescription: tb("confirmDescription", { name: "{name}" }),
    confirm: tb("confirm"),
    cancel: tb("cancel"),
    blocked: tb("blocked", { name: "{name}" }),
    unblocked: tb("unblocked", { name: "{name}" }),
    failed: tb("failed"),
    mute: tm("mute"),
    unmute: tm("unmute"),
    muted: tm("muted", { name: "{name}" }),
    unmuted: tm("unmuted", { name: "{name}" }),
    report: reportLabels(tr, "profile"),
  };

  return (
    <article className="flex flex-col gap-8">
      <Card
        render={<header />}
        padding="lg"
        // No próprio perfil, o computador põe bio e redes ao lado da
        // identidade. Os botões de editar e de mais opções ficam no canto.
        className={cn(
          "relative flex flex-col gap-3 md:p-6",
          isOwn && "md:grid md:grid-cols-2 md:items-center md:gap-8 md:pr-18",
          // Espaço do botão de seguir, que no desktop fica no alto, junto do
          // menu.
          !isOwn && !isBlocked && "md:pr-64",
        )}
      >
        <div className="flex min-w-0 items-start gap-4 md:gap-6">
          <UserAvatar
            size="lg"
            avatarUrl={profile.avatarUrl}
            displayName={profile.displayName}
            handle={profile.handle}
            className="data-[size=lg]:size-28! md:data-[size=lg]:size-24! lg:data-[size=lg]:size-32!"
            fallbackClassName="text-xl md:text-2xl lg:text-4xl"
          />
          <div className="max-md:@container flex min-w-0 flex-1 flex-col gap-1">
            <h1
              // Celular, nome comprido: a fonte encolhe até caber a maior
              // palavra na largura do bloco (0,9em por letra, a fonte é
              // larga), com piso de 18px; só abaixo disso a palavra quebra. No
              // desktop o bloco fica numa coluna `auto` e não serve de
              // contêiner: tamanho fixo.
              style={
                {
                  "--name-fit": `clamp(1.125rem, calc((100cqw - 2.75rem) / (${longestWord(name)} * 0.9)), 1.5rem)`,
                } as CSSProperties
              }
              className="pr-11 text-profile-name font-brand font-extrabold font-stretch-expanded break-words md:pr-0"
            >
              {name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="min-w-0 text-muted-foreground break-words">
                @{profile.handle}
              </p>
              {followsMe ? <FollowsYouBadge label={tf("followsYou")} /> : null}
            </div>
            {profile.isPrivate ? (
              <Badge
                variant="secondary"
                className="w-fit"
                title={isOwn ? t("privateHint") : undefined}
              >
                {t("private")}
              </Badge>
            ) : null}
            {isBlocked ? null : (
              <FollowCounts
                label={tf("countsLabel")}
                listsHref={
                  profile.canSeeDetails
                    ? {
                        followers: `${profilePath(profile.handle)}/seguidores`,
                        following: `${profilePath(profile.handle)}/seguindo`,
                      }
                    : null
                }
                followers={
                  <>
                    <strong className="tabular-nums">
                      {format.format(counts.followers)}
                    </strong>{" "}
                    <span className="text-muted-foreground">
                      {tf("followersLabel", { count: counts.followers })}
                    </span>
                  </>
                }
                following={
                  <>
                    <strong className="tabular-nums">
                      {format.format(counts.following)}
                    </strong>{" "}
                    <span className="text-muted-foreground">
                      {tf("followingLabel")}
                    </span>
                  </>
                }
              />
            )}
          </div>
        </div>
        <div
          className={cn(
            "flex min-w-0 flex-col gap-3 empty:hidden",
            isOwn && "md:flex-col-reverse md:justify-end",
          )}
        >
          <SocialLinks links={socialItems} listLabel={t("socialLinks")} />
          {profile.canSeeDetails && profile.bio ? (
            <p className="min-w-0 whitespace-pre-line break-words">
              {profile.bio}
            </p>
          ) : null}
        </div>
        <div className="absolute top-4 right-4 z-10">
          {isOwn ? (
            <IconButton
              aria-label={t("edit")}
              render={<Link href="/configuracoes/perfil" />}
              nativeButton={false}
            >
              <Icon name="create" />
            </IconButton>
          ) : (
            <ProfileActionsMenu
              profileId={profile.id}
              name={name}
              blocked={isBlocked}
              muted={isMuted}
              labels={menuLabels}
            />
          )}
        </div>
        {isOwn || isBlocked ? null : (
          <FollowButton
            profileId={profile.id}
            name={name}
            status={followStatus}
            followsYou={followsMe}
            labels={followButtonLabels(tf)}
            pill
            className="w-full md:absolute md:top-4 md:right-18 md:w-auto"
          />
        )}
      </Card>
      {isOwn && requests.length > 0 ? (
        <FollowRequests
          requests={requests}
          labels={{
            title: tf("requestsTitle"),
            accept: tf("accept"),
            decline: tf("decline"),
            acceptAria: tf("acceptAria", { name: "{name}" }),
            declineAria: tf("declineAria", { name: "{name}" }),
            accepted: tf("accepted", { name: "{name}" }),
            declined: tf("declined", { name: "{name}" }),
            failed: tf("failed"),
          }}
        />
      ) : null}
      {stats ? (
        <StatsList
          stats={stats}
          label={t("stats")}
          href={isOwn ? "/estatisticas" : undefined}
        />
      ) : (
        <p className="text-muted-foreground">
          {isBlocked
            ? t("blockedNotice", { name })
            : followStatus === "requested"
              ? t("privateRequested", { name })
              : t("privateNotice", { name })}
        </p>
      )}
      {isOwn ? <NoticeHost /> : null}
      {season || medals.length > 0 ? (
        // No computador, Rewatch e Medalhas dividem a linha.
        <div className="grid gap-3 md:auto-cols-fr md:grid-flow-col">
          {season ? (
            <RewatchProfileRow
              title={tw("entry.row", { year: season.year })}
              action={tw("entry.see")}
            />
          ) : null}
          {medals.length > 0 ? (
            <MedalRow
              title={t("medals")}
              href={`${profilePath(profile.handle)}/medalhas`}
              thumbs={await shownMedals(medals)}
            />
          ) : null}
        </div>
      ) : null}
      {isOwn ? (
        <Suspense
          fallback={
            <LoadingRegion>
              <PosterGridSkeleton count={5} />
            </LoadingRegion>
          }
        >
          <LibraryPreview user={user} />
        </Suspense>
      ) : null}
      {!isOwn && profile.canSeeDetails && !isBlocked ? (
        <Suspense
          fallback={
            <LoadingRegion>
              <PosterGridSkeleton count={5} />
            </LoadingRegion>
          }
        >
          <PersonLibraryPreview
            user={user}
            handle={profile.handle}
            basePath={profilePath(profile.handle)}
          />
        </Suspense>
      ) : null}
      {isOwn ? (
        // No celular o roadmap fica na própria tela (#250); no desktop vem do
        // menu da foto.
        <div className="md:hidden">
          <RoadmapTeaser />
        </div>
      ) : null}
    </article>
  );
}

async function StatsList({
  stats,
  label,
  href,
}: {
  stats: ProfileStats;
  label: string;
  // Só no perfil próprio: cada cartão leva às Estatísticas (#564).
  href?: string;
}) {
  const t = await getTranslations("Profile");
  const format = new Intl.NumberFormat("pt-BR");
  const time = watchedTime(stats.minutesWatched);
  // O número fica grande e a unidade pequena ao lado ("1 mês 15 dias"), para
  // totais enormes caberem no cartão sem passar para o vizinho.
  const unitLabel = (part: WatchedTimePart) => t("timeUnit", part);
  const timeValue = {
    number: format.format(time.primary.value),
    unit: [
      unitLabel(time.primary),
      ...(time.secondary
        ? [format.format(time.secondary.value), unitLabel(time.secondary)]
        : []),
    ].join(" "),
  };
  const items: {
    key: string;
    name: string;
    value: { number: string; unit?: string };
  }[] = [
    {
      key: "series",
      name: t("series", { count: stats.seriesCount }),
      value: { number: format.format(stats.seriesCount) },
    },
    {
      key: "movies",
      name: t("movies", { count: stats.moviesCount }),
      value: { number: format.format(stats.moviesCount) },
    },
    {
      key: "episodes",
      name: t("episodes", { count: stats.episodesCount }),
      value: { number: format.format(stats.episodesCount) },
    },
    { key: "time", name: t("time"), value: timeValue },
    {
      key: "ratings",
      name: t("ratings", { count: stats.ratingsCount }),
      value: { number: format.format(stats.ratingsCount) },
    },
  ];
  // No celular os números rolam para o lado (com a dica de rolagem das
  // temporadas); a partir de md ocupam a linha toda em 5 colunas (6 no perfil
  // próprio, com o cartão "Ver tudo").
  const cardClass = "flex min-w-32 shrink-0 flex-col-reverse md:min-w-0";
  if (href) {
    const tStats = await getTranslations("Stats");
    return (
      <section aria-label={label}>
        <ScrollHintRow bleed>
          <ul className="flex w-max gap-3 md:grid md:w-auto md:grid-cols-6">
            {items.map(({ key, name, value }) => (
              <li key={key} className="flex">
                <Card
                  interactive
                  render={<Link href={href} />}
                  className={cn(cardClass, "w-full")}
                >
                  <span className="text-sm whitespace-nowrap text-muted-foreground">
                    {name}
                  </span>
                  <span className="text-2xl font-semibold whitespace-nowrap tabular-nums">
                    {value.number}
                    {value.unit && (
                      <span className="ml-1 text-sm font-normal text-muted-foreground">
                        {value.unit}
                      </span>
                    )}
                  </span>
                </Card>
              </li>
            ))}
            <li className="flex">
              <Card
                interactive
                render={<Link href={href} />}
                className={cn(cardClass, "w-full")}
              >
                <span className="text-sm whitespace-nowrap text-muted-foreground">
                  {tStats("seeAll")}
                </span>
                <span className="flex items-center text-2xl leading-8 font-semibold">
                  <Icon name="chevronForward" className="size-6" />
                </span>
              </Card>
            </li>
          </ul>
        </ScrollHintRow>
      </section>
    );
  }
  return (
    <section aria-label={label}>
      <ScrollHintRow bleed>
        <dl className="flex w-max gap-3 md:grid md:w-auto md:grid-cols-5">
          {items.map(({ key, name, value }) => (
            <Card
              key={key}
              className="flex min-w-32 shrink-0 flex-col-reverse md:min-w-0"
            >
              <dt className="text-sm whitespace-nowrap text-muted-foreground">
                {name}
              </dt>
              <dd className="text-2xl font-semibold whitespace-nowrap tabular-nums">
                {value.number}
                {value.unit && (
                  <span className="ml-1 text-sm font-normal text-muted-foreground">
                    {value.unit}
                  </span>
                )}
              </dd>
            </Card>
          ))}
        </dl>
      </ScrollHintRow>
    </section>
  );
}
