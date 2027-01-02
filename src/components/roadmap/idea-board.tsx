"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  listIdeasAction,
  unvoteIdeaAction,
  voteIdeaAction,
} from "@/app/_ideas/actions";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { FilterMenu } from "@/components/filter-menu";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/page-header";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { IdeaFilter, IdeaSort } from "@/contracts/idea";
import type { Idea, MyIdea, VoteState } from "@/domain/idea/ports";
import { IdeaCard } from "./idea-card";
import { fill, type IdeaLabels } from "./labels";
import { LoginPromptDialog } from "./login-prompt-dialog";
import { MyIdeas } from "./my-ideas";
import { SuggestIdeaDialog, type SuggestDraft } from "./suggest-idea-dialog";

type Page = { items: Idea[]; nextCursor: string | null };
type Load = "idle" | "loading" | "more" | "error";
type Tab = "developing" | "ideas" | "shipped";

// Tela de /em-breve (#266): ideias da equipe e da comunidade, votação e
// sugestão, em três abas por situação. "Em desenvolvimento" não muda com busca,
// filtro nem ordem. O estado de voto é otimista: volta ao valor anterior se o
// servidor recusar. Os dados vêm do banco (#265), sem lista fixa no código.
export function IdeaBoard({
  initial,
  initialError,
  mine,
  loggedIn,
  loginHref,
  title,
  labels,
}: {
  initial: Page;
  initialError: boolean;
  mine: MyIdea[] | null;
  loggedIn: boolean;
  loginHref: string;
  title: string;
  labels: IdeaLabels;
}) {
  const router = useRouter();
  const [developing, setDeveloping] = useState(() =>
    initial.items.filter((i) => i.status === "in_development"),
  );

  const [tab, setTab] = useState<Tab>(() =>
    initial.items.some((i) => i.status === "in_development")
      ? "developing"
      : "ideas",
  );
  const [sort, setSort] = useState<IdeaSort>("top");
  const [filter, setFilter] = useState<IdeaFilter>("all");
  const [query, setQuery] = useState("");
  // A aba "Lançado" é a mesma lista, com o filtro fixo.
  const listFilter: IdeaFilter = tab === "shipped" ? "shipped" : filter;
  const [page, setPage] = useState<Page>(initial);
  const [load, setLoad] = useState<Load>(initialError ? "error" : "idle");
  const [votes, setVotes] = useState<Record<string, VoteState>>({});
  const inflight = useRef(new Set<string>());
  const request = useRef(0);
  // Parâmetros da lista já carregada: só recarrega quando mudam (o efeito roda
  // duas vezes no modo estrito do desenvolvimento).
  const loaded = useRef(`top|all|`);

  const [loginReason, setLoginReason] = useState<"vote" | "suggest" | null>(
    null,
  );
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [draft, setDraft] = useState<SuggestDraft>({ title: "", details: "" });

  async function fetchPage(cursor?: string) {
    const id = ++request.current;
    setLoad(cursor ? "more" : "loading");
    try {
      const result = await listIdeasAction({
        sort,
        filter: listFilter,
        query: query.trim() || undefined,
        cursor,
      });
      if (id !== request.current) return;
      if (!result.ok) {
        // Falha na primeira página: some a lista antiga (era de outra busca).
        if (!cursor) setPage({ items: [], nextCursor: null });
        setLoad("error");
        return;
      }
      if (!cursor) {
        // Contagens do servidor valem de novo; o topo só muda na lista padrão.
        setVotes({});
        if (listFilter === "all" && !query.trim()) {
          setDeveloping(
            result.value.items.filter((i) => i.status === "in_development"),
          );
        }
      }
      setPage((prev) =>
        cursor
          ? {
              items: [...prev.items, ...result.value.items],
              nextCursor: result.value.nextCursor,
            }
          : result.value,
      );
      setLoad("idle");
    } catch {
      if (id === request.current) {
        if (!cursor) setPage({ items: [], nextCursor: null });
        setLoad("error");
      }
    }
  }

  // Busca (com atraso), ordem e filtro recarregam a primeira página.
  useEffect(() => {
    const key = `${sort}|${listFilter}|${query.trim()}`;
    if (loaded.current === key) return;
    loaded.current = key;
    const timer = setTimeout(() => void fetchPage(), query ? 300 : 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort, listFilter, query]);

  const current = (idea: {
    id: string;
    voted: boolean;
    voteCount: number;
  }): VoteState => votes[idea.id] ?? idea;

  async function toggleVote(idea: {
    id: string;
    voted: boolean;
    voteCount: number;
  }) {
    if (!loggedIn) {
      setLoginReason("vote");
      return;
    }
    if (inflight.current.has(idea.id)) return;
    inflight.current.add(idea.id);
    const before = current(idea);
    const next = {
      voted: !before.voted,
      voteCount: Math.max(0, before.voteCount + (before.voted ? -1 : 1)),
    };
    setVotes((v) => ({ ...v, [idea.id]: next }));
    try {
      const result = await (before.voted
        ? unvoteIdeaAction(idea.id)
        : voteIdeaAction(idea.id));
      if (result.ok) {
        setVotes((v) => ({ ...v, [idea.id]: result.value }));
      } else {
        setVotes((v) => ({ ...v, [idea.id]: before }));
        toast.error(
          result.error.code === "CLOSED"
            ? labels.voteClosed
            : result.error.message || labels.voteFailed,
        );
      }
    } catch {
      setVotes((v) => ({ ...v, [idea.id]: before }));
      toast.error(labels.voteFailed);
    } finally {
      inflight.current.delete(idea.id);
    }
  }

  function openSuggest(prefill?: string) {
    if (!loggedIn) {
      setLoginReason("suggest");
      return;
    }
    if (prefill) setDraft((d) => ({ ...d, title: prefill.slice(0, 80) }));
    setSuggestOpen(true);
  }

  function changeTab(next: Tab) {
    const nextFilter = next === "shipped" ? "shipped" : filter;
    // A lista na tela é de outro filtro: mostra o carregando até a nova chegar.
    if (next !== "developing" && nextFilter !== loadedFilter()) {
      setPage({ items: [], nextCursor: null });
      setLoad("loading");
    }
    setTab(next);
  }
  const loadedFilter = () => loaded.current.split("|")[1];

  const community = page.items.filter((i) =>
    tab === "shipped"
      ? i.status === "shipped"
      : i.status !== "in_development" && i.status !== "shipped",
  );
  const searching = query.trim() !== "";

  const suggestButton = (
    <Button type="button" onClick={() => openSuggest()}>
      <Icon name="add" />
      {labels.suggest}
    </Button>
  );

  return (
    <>
      <PageHeader
        back={<BackLink fallbackHref="/" />}
        title={title}
        action={<div className="max-md:hidden">{suggestButton}</div>}
      />
      <p className="text-muted-foreground">{labels.description}</p>
      <div className="md:hidden">{suggestButton}</div>

      <div className="md:max-w-md">
        <SegmentedControl
          fill
          value={tab}
          onChange={changeTab}
          ariaLabel={labels.tabs}
          options={[
            { value: "developing", label: labels.inDevelopment },
            { value: "ideas", label: labels.tabIdeas },
            { value: "shipped", label: labels.tabShipped },
          ]}
        />
      </div>

      {tab === "developing" ? (
        developing.length > 0 ? (
          <ul
            aria-label={labels.inDevelopment}
            className="grid gap-3 md:grid-cols-2"
          >
            {developing.map((idea) => (
              <IdeaCard
                key={idea.id}
                idea={idea}
                showProgress
                voted={current(idea).voted}
                voteCount={current(idea).voteCount}
                onToggleVote={() => void toggleVote(idea)}
                labels={labels}
              />
            ))}
          </ul>
        ) : (
          <EmptyState title={labels.developingEmpty} />
        )
      ) : null}

      {tab === "developing" && !loggedIn ? (
        <p className="text-center text-sm text-muted-foreground">
          {labels.visitorNote}
        </p>
      ) : null}

      {tab === "ideas" && mine ? (
        <MyIdeas ideas={mine} labels={labels} />
      ) : null}

      {tab === "developing" ? null : (
        <section
          aria-label={tab === "shipped" ? labels.tabShipped : labels.community}
          className="grid gap-3"
        >
          <div className="flex items-center gap-2">
            <Input
              variant="search"
              type="search"
              aria-label={labels.searchLabel}
              placeholder={labels.searchPlaceholder}
              value={query}
              maxLength={80}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 md:max-w-md"
            />
            <FilterMenu
              label={labels.filterLabel}
              count={
                Number(sort !== "top") +
                Number(tab === "ideas" && filter !== "all")
              }
              groups={[
                {
                  label: labels.sortGroup,
                  value: sort,
                  onChange: (v) => setSort(v as IdeaSort),
                  options: [
                    { value: "top", label: labels.sortTop },
                    { value: "recent", label: labels.sortRecent },
                  ],
                },
                ...(tab === "ideas"
                  ? [
                      {
                        label: labels.showGroup,
                        value: filter,
                        onChange: (v: string) => setFilter(v as IdeaFilter),
                        options: [
                          { value: "all", label: labels.showAll },
                          { value: "planned", label: labels.showPlanned },
                        ],
                      },
                    ]
                  : []),
              ]}
            />
          </div>

          {load === "loading" ? (
            <div className="grid gap-3" aria-busy>
              {[0, 1, 2].map((n) => (
                <Skeleton key={n} className="h-24 rounded-card" />
              ))}
            </div>
          ) : load === "error" && community.length === 0 ? (
            <EmptyState
              title={labels.loadError}
              action={
                <Button type="button" onClick={() => void fetchPage()}>
                  {labels.retry}
                </Button>
              }
            />
          ) : community.length === 0 && load === "idle" ? (
            searching ? (
              <EmptyState
                title={labels.searchEmptyTitle}
                description={labels.searchEmptyDescription}
                action={
                  <Button
                    type="button"
                    onClick={() => openSuggest(query.trim())}
                  >
                    {fill(labels.searchEmptyAction, { query: query.trim() })}
                  </Button>
                }
              />
            ) : tab === "shipped" ? (
              <EmptyState title={labels.shippedEmpty} />
            ) : (
              <EmptyState
                title={labels.emptyTitle}
                description={labels.emptyDescription}
                action={
                  <Button type="button" onClick={() => openSuggest()}>
                    {labels.suggest}
                  </Button>
                }
              />
            )
          ) : (
            <>
              <ul className="grid gap-3 md:grid-cols-2">
                {community.map((idea) => (
                  <IdeaCard
                    key={idea.id}
                    idea={idea}
                    voted={current(idea).voted}
                    voteCount={current(idea).voteCount}
                    onToggleVote={() => void toggleVote(idea)}
                    labels={labels}
                  />
                ))}
              </ul>
              {load === "error" ? (
                <p role="alert" className="text-sm text-destructive">
                  {labels.loadError}{" "}
                  <button
                    type="button"
                    className="underline"
                    onClick={() => void fetchPage(page.nextCursor ?? undefined)}
                  >
                    {labels.retry}
                  </button>
                </p>
              ) : null}
              {page.nextCursor ? (
                <Button
                  type="button"
                  variant="outline"
                  className="mx-auto"
                  disabled={load === "more"}
                  onClick={() => void fetchPage(page.nextCursor ?? undefined)}
                >
                  {load === "more" ? labels.loadingMore : labels.loadMore}
                </Button>
              ) : null}
            </>
          )}

          {!loggedIn ? (
            <p className="text-center text-sm text-muted-foreground">
              {labels.visitorNote}
            </p>
          ) : null}
        </section>
      )}

      <SuggestIdeaDialog
        open={suggestOpen}
        onOpenChange={setSuggestOpen}
        draft={draft}
        onDraftChange={setDraft}
        onSubmitted={() => router.refresh()}
        voteState={current}
        onToggleVote={(idea) => void toggleVote(idea)}
        labels={labels}
      />
      <LoginPromptDialog
        reason={loginReason}
        onClose={() => setLoginReason(null)}
        loginHref={loginHref}
        labels={labels}
      />
    </>
  );
}
