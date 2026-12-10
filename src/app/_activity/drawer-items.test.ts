import { describe, expect, it } from "vitest";
import type { FriendActivityEvent } from "@/domain/activity/ports";
import { toDrawerItem } from "./drawer-items";

const t = (key: string, v?: Record<string, string | number>) =>
  `${key}${v ? JSON.stringify(v) : ""}`;

const base: FriendActivityEvent = {
  kind: "watched",
  eventKey: "w:1",
  occurredAt: new Date("2026-12-09T10:00:00Z"),
  cursorAt: "2026-12-09 10:00:00+00",
  actor: { id: "a", handle: "ana", displayName: null, avatarUrl: null },
  title: { id: "t1", name: "Série", posterPath: null, mediaType: "tv" },
  from: { season: 1, episode: 1 },
  to: { season: 1, episode: 3 },
  itemCount: 3,
  halfStars: null,
  comment: null,
};

describe("toDrawerItem", () => {
  it("assistiu: faixa de episódios, link do título e nome de usuário sem nome", () => {
    const i = toDrawerItem(base, t);
    expect(i.actor.name).toBe("ana");
    expect(i.titleHref).toBe("/titulo/t1");
    expect(i.range).toContain("range");
    expect(i.stars).toBeNull();
    expect(i.cursor).toEqual({ cursorAt: base.cursorAt, eventKey: "w:1" });
  });

  it("um episódio só usa o texto curto e leva a nota", () => {
    const i = toDrawerItem(
      { ...base, to: base.from, itemCount: 1, halfStars: 9 },
      t,
    );
    expect(i.range).toContain("rangeOne");
    expect(i.stars).toBe("4,5");
  });

  it("comentário com spoiler não manda o texto", () => {
    const i = toDrawerItem(
      {
        ...base,
        kind: "comment",
        from: null,
        to: null,
        comment: {
          id: "c",
          body: "o vilão é ele",
          containsSpoilers: true,
          author: { id: "a", handle: "ana", displayName: null },
        },
      },
      t,
    );
    expect(i.range).toBeNull();
    expect(i.comment).toEqual({ text: "spoiler", spoiler: true });
  });
});
