import { and, eq, getTableColumns, inArray, or, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import type {
  AccountExport,
  AccountExportRepository,
  ExportRecord,
} from "@/domain/account/export-data";
import { type Db, getDb, type Tx } from "./client";
import {
  accountPrivacy,
  appVersionSeen,
  blocks,
  characterVotes,
  commentLikes,
  comments,
  discoverPreferences,
  earlyAccessMembers,
  earlyAccessRequests,
  episodes,
  extensionTokens,
  externalIds,
  featureFeedback,
  featureIdeas,
  featureIdeaVotes,
  featureUsageEvents,
  follows,
  importBatches,
  itemReactions,
  moderationContests,
  mutes,
  notificationPreferences,
  notifications,
  profiles,
  ratingComparisons,
  ratings,
  recentSearches,
  reports,
  seasons,
  seriesRounds,
  titles,
  titleTranslations,
  userEpisodeProgress,
  userTitles,
  watchEvents,
} from "./schema";
import { unmatchedTable } from "./import-repository";

// Fora da exportação: hashes, detalhes internos, ids de quem moderou ou
// administrou e de quem gerou um aviso (o app não lista quem curtiu, #396).
const HIDDEN = new Set([
  "userId",
  "tokenHash",
  "dedupeKey",
  "reviewerId",
  "grantedBy",
  "decidedBy",
  "actorId",
  "actorIds",
]);

// Roda dentro do `withUser`. O filtro por pessoa é explícito em todas as
// consultas porque o RLS deixa moderador e admin lerem linhas de outras contas.
export function createAccountExportRepository(tx: Tx): AccountExportRepository {
  return {
    async collect(userId) {
      const data: AccountExport = {};
      // A coluna da 0111 pode ainda não existir (#582).
      const pending = await unmatchedTable(tx);
      const datasets: [string, PgTable, PgColumn[]][] = [
        ["perfil", profiles, [profiles.id]],
        ["privacidade", accountPrivacy, [accountPrivacy.userId]],
        ["versaoVista", appVersionSeen, [appVersionSeen.userId]],
        ["biblioteca", userTitles, [userTitles.userId]],
        [
          "episodiosAssistidos",
          userEpisodeProgress,
          [userEpisodeProgress.userId],
        ],
        ["registrosAssistido", watchEvents, [watchEvents.userId]],
        ["rodadasDeReassistir", seriesRounds, [seriesRounds.userId]],
        ["notas", ratings, [ratings.userId]],
        ["comparacoesDeNota", ratingComparisons, [ratingComparisons.userId]],
        ["comentarios", comments, [comments.userId]],
        ["curtidas", commentLikes, [commentLikes.userId]],
        ["reacoes", itemReactions, [itemReactions.userId]],
        ["votosEmPersonagem", characterVotes, [characterVotes.userId]],
        ["seguidores", follows, [follows.followerId, follows.followeeId]],
        ["bloqueios", blocks, [blocks.blockerId]],
        ["silenciados", mutes, [mutes.muterId]],
        ["buscasRecentes", recentSearches, [recentSearches.userId]],
        [
          "preferenciasDescobrir",
          discoverPreferences,
          [discoverPreferences.userId],
        ],
        ["importacoes", importBatches, [importBatches.userId]],
        ["pendenciasDeImportacao", pending, [pending.userId]],
        ["tokensDaExtensao", extensionTokens, [extensionTokens.userId]],
        ["notificacoes", notifications, [notifications.userId]],
        [
          "preferenciasDeNotificacao",
          notificationPreferences,
          [notificationPreferences.userId],
        ],
        ["acessoAntecipado", earlyAccessMembers, [earlyAccessMembers.userId]],
        [
          "pedidosDeAcessoAntecipado",
          earlyAccessRequests,
          [earlyAccessRequests.userId],
        ],
        ["ideias", featureIdeas, [featureIdeas.authorId]],
        ["votosEmIdeias", featureIdeaVotes, [featureIdeaVotes.userId]],
        ["denunciasFeitas", reports, [reports.reporterId]],
        ["contestacoes", moderationContests, [moderationContests.userId]],
      ];

      // As tabelas da 0112 podem ainda não existir (#645).
      const [feedback] = await tx.execute<{ ok: boolean }>(
        sql`select to_regclass('public.feature_feedback') is not null as ok`,
      );
      if (feedback?.ok) {
        datasets.push(
          [
            "feedbackDoAcessoAntecipado",
            featureFeedback,
            [featureFeedback.userId],
          ],
          [
            "usoDeFuncionalidadesEmTeste",
            featureUsageEvents,
            [featureUsageEvents.userId],
          ],
        );
      }

      // Uma consulta de cada vez dentro da transação (#527).
      for (const [name, table, owners] of datasets) {
        const columns = Object.fromEntries(
          Object.entries(getTableColumns(table)).filter(
            ([key]) => !HIDDEN.has(key),
          ),
        );
        data[name] = await tx
          .select(columns)
          .from(table)
          .where(or(...owners.map((column) => eq(column, userId))));
      }

      // O que o RLS não deixa ler vem de uma função do banco (registros de
      // acesso, medidas da moderação, e-mails enviados).
      const rows = await tx.execute<{ data: AccountExport }>(
        sql`select app.export_my_restricted_data() as data`,
      );
      Object.assign(data, Array.from(rows)[0]?.data);

      // A tabela das preferências de e-mail não tem leitura direta.
      const email = await tx.execute<{ enabled: boolean }>(
        sql`select app.email_announcements_preference_get() as enabled`,
      );
      data.avisosDeNovidadesPorEmail = [
        { ativado: Array.from(email)[0]?.enabled === true },
      ];

      await nameTitles(tx, data);
      await nameProfiles(tx, data);
      return data;
    },
  };
}

// Junta o nome da obra e o número do episódio, para o arquivo fazer sentido
// fora do Flomo.
async function nameTitles(tx: Tx, data: AccountExport) {
  const records: ExportRecord[] = Object.values(data).flat();
  const idsOf = (...keys: string[]) => [
    ...new Set(
      records.flatMap((r) =>
        keys.flatMap((key) => (typeof r[key] === "string" ? [r[key]] : [])),
      ),
    ),
  ];

  const titleIds = idsOf("titleId", "otherTitleId");
  const episodeIds = idsOf("episodeId", "otherEpisodeId");
  const titleRows = titleIds.length
    ? await tx
        .select({
          id: titles.id,
          name: sql<string>`coalesce(${titleTranslations.title}, ${titles.originalTitle})`,
        })
        .from(titles)
        .leftJoin(
          titleTranslations,
          and(
            eq(titleTranslations.titleId, titles.id),
            eq(titleTranslations.locale, "pt-BR"),
          ),
        )
        .where(inArray(titles.id, titleIds))
    : [];
  const episodeRows = episodeIds.length
    ? await tx
        .select({
          id: episodes.id,
          season: seasons.seasonNumber,
          episode: episodes.episodeNumber,
        })
        .from(episodes)
        .innerJoin(seasons, eq(episodes.seasonId, seasons.id))
        .where(inArray(episodes.id, episodeIds))
    : [];

  const names = new Map(titleRows.map((r) => [r.id, r.name]));
  const numbers = new Map(episodeRows.map((r) => [r.id, r]));
  for (const record of records) {
    if (typeof record.titleId === "string") {
      record.titulo = names.get(record.titleId) ?? null;
    }
    if (typeof record.episodeId === "string") {
      const found = numbers.get(record.episodeId);
      record.temporada = found?.season ?? null;
      record.episodio = found?.episode ?? null;
    }
    // O item comparado com este, nas comparações de nota.
    if (typeof record.otherTitleId === "string") {
      record.outroTitulo = names.get(record.otherTitleId) ?? null;
    }
    if (typeof record.otherEpisodeId === "string") {
      const found = numbers.get(record.otherEpisodeId);
      record.outraTemporada = found?.season ?? null;
      record.outroEpisodio = found?.episode ?? null;
    }
  }
}

// Junta o nome de usuário de quem aparece nas listas de seguidores, bloqueios
// e silenciados.
async function nameProfiles(tx: Tx, data: AccountExport) {
  const columns = {
    followerId: "seguidor",
    followeeId: "seguido",
    blockedId: "bloqueado",
    mutedId: "silenciado",
  };
  const records = [data.seguidores, data.bloqueios, data.silenciados].flat();
  const ids = [
    ...new Set(
      records.flatMap((r) =>
        Object.keys(columns).flatMap((key) =>
          typeof r[key] === "string" ? [r[key]] : [],
        ),
      ),
    ),
  ];
  if (!ids.length) return;
  const rows = await tx
    .select({ id: profiles.id, handle: profiles.handle })
    .from(profiles)
    .where(inArray(profiles.id, ids));
  const handles = new Map(rows.map((r) => [r.id, r.handle]));
  for (const record of records) {
    for (const [key, name] of Object.entries(columns)) {
      const id = record[key];
      if (typeof id === "string") record[name] = handles.get(id) ?? null;
    }
  }
}

// Junta o id do TMDB e o tipo (`movie` ou `tv`) a cada registro de uma obra,
// para o arquivo poder ser importado em outro serviço. O episódio é
// identificado pela série, temporada e número. Roda fora do `withUser`:
// `external_ids` é catálogo, lido só pelo usuário do app (migration 0019).
export async function addTmdbIds(data: AccountExport, db: Db | Tx = getDb()) {
  const records = Object.values(data).flat();
  const titleIds = [
    ...new Set(
      records.flatMap((r) =>
        [r.titleId, r.otherTitleId].filter((id) => typeof id === "string"),
      ),
    ),
  ];
  if (!titleIds.length) return;

  const rows = await db
    .select({
      id: externalIds.entityId,
      type: externalIds.entityType,
      tmdbId: externalIds.externalId,
    })
    .from(externalIds)
    .where(
      and(
        eq(externalIds.provider, "tmdb"),
        inArray(externalIds.entityType, ["movie", "tv"]),
        inArray(externalIds.entityId, titleIds),
      ),
    );
  const found = new Map(rows.map((r) => [r.id, r]));
  for (const record of records) {
    if (typeof record.titleId === "string") {
      const title = found.get(record.titleId);
      record.tipo = title?.type ?? null;
      record.tmdbId = title ? Number(title.tmdbId) : null;
    }
    if (typeof record.otherTitleId === "string") {
      const other = found.get(record.otherTitleId);
      record.outroTmdbId = other ? Number(other.tmdbId) : null;
    }
  }
}
