import { describe, expect, it } from "vitest";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import type { ViewerProfileId } from "@/domain/recap/profile";
import type { RewatchText } from "../format";
import { profileEvidence } from "./profile-evidence";

// Devolve a chave no lugar do texto: o teste olha os números e quais aparecem.
const text = {
  t: (key: string) => key,
  nf: new Intl.NumberFormat("pt-BR"),
  time: (minutes: number) => `${minutes / 60} h`,
} as unknown as RewatchText;

const evidence = (
  id: ViewerProfileId,
  value: number,
  blocks: Partial<YearRecap> = {},
) =>
  profileEvidence(
    { profile: { id, value }, ...blocks } as YearRecap,
    text,
    (reaction) => reaction,
  ).map((f) => f.value);

describe("profileEvidence", () => {
  it("sem perfil, nada", () => {
    expect(
      profileEvidence({ profile: null } as YearRecap, text, (r) => r),
    ).toEqual([]);
  });

  it("fração vira porcentagem e contagem fica inteira", () => {
    expect(evidence("critica", 0.876)).toEqual(["88%"]);
    expect(evidence("conversa", 1200)).toEqual(["1.200"]);
    expect(evidence("emocao", 0.62)).toEqual(["6"]);
  });

  it("segundo número só existe quando há dado", () => {
    const social = { comments: 30, likesReceived: 0 };
    expect(evidence("conversa", 30, { social })).toEqual(["30"]);
    expect(
      evidence("conversa", 30, { social: { ...social, likesReceived: 4 } }),
    ).toEqual(["30", "4"]);
  });

  it("descoberta conta os títulos fora do idioma principal", () => {
    const languages = [
      { code: "en", titles: 20 },
      { code: "ko", titles: 5 },
      { code: "pt", titles: 3 },
    ];
    expect(evidence("descoberta", 3, { languages })).toEqual(["3", "8"]);
  });
});
