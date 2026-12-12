import { describe, expect, it } from "vitest";
import {
  actorDisplayName,
  notificationHref,
  notificationTextKey,
} from "./view";

const actor = {
  id: "a1",
  handle: "ana",
  displayName: null,
  avatarUrl: null,
};
const profilePath = (h: string) => `/perfil/${h}`;
const targets = new Map([
  ["c1", { titleId: "t1", episodeId: null }],
  ["c2", { titleId: "t1", episodeId: "e1" }],
]);

describe("notificationHref", () => {
  it("leva ao perfil de quem agiu nos tipos de seguir", () => {
    for (const type of [
      "follow_request",
      "new_follower",
      "follow_accepted",
    ] as const) {
      expect(
        notificationHref({ type, actor, targetId: null }, targets, profilePath),
      ).toBe("/perfil/ana");
    }
  });

  it("leva aos comentários do título ou do episódio", () => {
    const base = { type: "comment_like" as const, actor };
    expect(
      notificationHref({ ...base, targetId: "c1" }, targets, profilePath),
    ).toBe("/titulo/t1#comentarios");
    expect(
      notificationHref({ ...base, targetId: "c2" }, targets, profilePath),
    ).toBe("/episodio/e1#comentarios");
  });

  it("não tem destino se o comentário não existe mais", () => {
    expect(
      notificationHref(
        { type: "comment_like", actor, targetId: "sumiu" },
        targets,
        profilePath,
      ),
    ).toBeNull();
  });

  it("leva os avisos de moderação à tela de avisos e a denúncia a lugar nenhum", () => {
    const n = { actor: null, targetId: "x" };
    expect(
      notificationHref(
        { ...n, type: "moderation_notice" },
        targets,
        profilePath,
      ),
    ).toBe("/avisos-da-moderacao");
    expect(
      notificationHref(
        { ...n, type: "moderation_sanction" },
        targets,
        profilePath,
      ),
    ).toBe("/avisos-da-moderacao");
    expect(
      notificationHref({ ...n, type: "report_outcome" }, targets, profilePath),
    ).toBeNull();
  });
});

describe("notificationTextKey", () => {
  it("usa a frase de grupo quando mais de uma pessoa curtiu", () => {
    expect(notificationTextKey({ type: "comment_like", actorCount: 1 })).toBe(
      "commentLike",
    );
    expect(notificationTextKey({ type: "comment_like", actorCount: 4 })).toBe(
      "commentLikeMany",
    );
  });
});

describe("actorDisplayName", () => {
  it("prefere o nome de exibição e cai para o nome de usuário", () => {
    expect(actorDisplayName({ handle: "ana", displayName: "Ana Souza" })).toBe(
      "Ana Souza",
    );
    expect(actorDisplayName({ handle: "ana", displayName: " " })).toBe("ana");
    expect(actorDisplayName(null)).toBeNull();
  });
});
