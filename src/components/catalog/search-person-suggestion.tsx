import { UserAvatar } from "@/components/profile/user-avatar";

// Conteúdo de uma sugestão de usuário no menu da busca: foto (iniciais), nome
// e nome de usuário. A linha (`li`, clique e destaque) é do `SearchCombobox`.
export function SearchPersonSuggestion({
  handle,
  displayName,
  avatarUrl,
}: {
  handle: string;
  displayName: string | null;
  avatarUrl?: string | null;
}) {
  return (
    <>
      <UserAvatar
        displayName={displayName}
        avatarUrl={avatarUrl}
        handle={handle}
        className="size-control-sm shrink-0 sm:size-control-lg"
      />
      <div className="min-w-0 flex-1">
        <div className="line-clamp-1 text-sm font-semibold break-words">
          {displayName ?? `@${handle}`}
        </div>
        {displayName ? (
          <div className="line-clamp-1 text-xs break-words text-muted-foreground">
            @{handle}
          </div>
        ) : null}
      </div>
    </>
  );
}
