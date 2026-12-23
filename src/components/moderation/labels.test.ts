import { describe, expect, it } from "vitest";
import { actionsFor, clearableFields, daysText, fill } from "./labels";

describe("fila de denúncias", () => {
  const profile = {
    handle: "maria.teste",
    displayName: "Maria",
    avatarUrl: null,
  };
  const report = {
    targetType: "comment" as const,
    comment: null,
    targetProfile: profile,
    targetBio: null,
  };
  const comment = {
    id: "c",
    titleId: "t",
    body: "x",
    containsSpoilers: false,
    moderationStatus: "published" as const,
    createdAt: new Date(0),
  };

  it("comentário existente aceita as quatro ações", () => {
    expect(actionsFor({ ...report, comment })).toEqual([
      "hide",
      "remove",
      "mark_spoiler",
      "dismiss",
    ]);
  });

  it("comentário apagado só aceita dispensar", () => {
    expect(actionsFor(report)).toEqual(["dismiss"]);
  });

  it("perfil com conteúdo aceita limpar ou dispensar", () => {
    const target = { ...report, targetType: "profile" as const };
    expect(actionsFor(target)).toEqual(["clear_profile", "dismiss"]);
    expect(clearableFields({ ...target, targetBio: "oi" })).toEqual([
      "display_name",
      "bio",
      "handle",
    ]);
  });

  it("perfil sem nada a limpar só aceita dispensar", () => {
    const empty = {
      ...report,
      targetType: "profile" as const,
      targetProfile: {
        handle: "u_0123456789ab",
        displayName: " ",
        avatarUrl: null,
      },
    };
    expect(clearableFields(empty)).toEqual([]);
    expect(actionsFor(empty)).toEqual(["dismiss"]);
    expect(actionsFor({ ...empty, targetProfile: null })).toEqual(["dismiss"]);
  });

  it("fill troca as chaves", () => {
    expect(fill("{a} e {b}", { a: "x" })).toBe("x e ");
  });
});

describe("daysText", () => {
  const labels = { daysOne: "{days} dia", daysOther: "{days} dias" };
  it("usa o singular só para 1 dia", () => {
    expect(daysText(labels, 1)).toBe("1 dia");
    expect(daysText(labels, 7)).toBe("7 dias");
    expect(daysText(labels, 30)).toBe("30 dias");
  });
});
