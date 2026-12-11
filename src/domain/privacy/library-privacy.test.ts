import { describe, expect, it } from "vitest";
import type { LibraryPrivacy } from "@/contracts/library-privacy";
import { getLibraryPrivacy, setLibraryShare } from "./library-privacy";
import type { LibraryPrivacyDeps } from "./ports";

const USER = { id: "11111111-0000-4000-8000-000000000001" };
const TODAY = "2026-12-10";

function fake(
  initial: { birthDate: string | null; privacy: LibraryPrivacy } | null,
) {
  let row = initial;
  const deps: LibraryPrivacyDeps = {
    privacy: {
      async find() {
        return row;
      },
      async save(_id, privacy) {
        row = { birthDate: row?.birthDate ?? null, privacy };
      },
    },
  };
  return {
    deps,
    get saved() {
      return row?.privacy;
    },
  };
}

describe("getLibraryPrivacy", () => {
  it("sem linha: fechada e notas desligadas, sem data", async () => {
    expect(await getLibraryPrivacy(fake(null).deps, USER, TODAY)).toEqual({
      hasBirthDate: false,
      sharing: { open: false, ratings: false },
    });
  });

  it("adulto sem escolha: aberta e com notas; menor: fechada e sem notas", async () => {
    const adult = fake({
      birthDate: "1990-01-01",
      privacy: { open: null, ratings: null },
    });
    const minor = fake({
      birthDate: "2015-01-01",
      privacy: { open: null, ratings: null },
    });
    expect(
      (await getLibraryPrivacy(adult.deps, USER, TODAY)).sharing.open,
    ).toBe(true);
    expect(
      (await getLibraryPrivacy(adult.deps, USER, TODAY)).sharing.ratings,
    ).toBe(true);
    expect(
      (await getLibraryPrivacy(minor.deps, USER, TODAY)).sharing.open,
    ).toBe(false);
    expect(
      (await getLibraryPrivacy(minor.deps, USER, TODAY)).sharing.ratings,
    ).toBe(false);
  });

  it("o gravado vale mais que o padrão", async () => {
    const f = fake({
      birthDate: "1990-01-01",
      privacy: { open: false, ratings: true },
    });
    expect((await getLibraryPrivacy(f.deps, USER, TODAY)).sharing).toEqual({
      open: false,
      ratings: true,
    });
  });
});

describe("setLibraryShare", () => {
  it("grava só o que difere do padrão e volta a nulo quando iguala", async () => {
    const f = fake({
      birthDate: "1990-01-01",
      privacy: { open: null, ratings: null },
    });
    await setLibraryShare(f.deps, USER, { key: "open", value: false }, TODAY);
    expect(f.saved).toEqual({ open: false, ratings: null });
    await setLibraryShare(f.deps, USER, { key: "open", value: true }, TODAY);
    expect(f.saved).toEqual({ open: null, ratings: null });
    await setLibraryShare(
      f.deps,
      USER,
      { key: "ratings", value: false },
      TODAY,
    );
    expect(f.saved).toEqual({ open: null, ratings: false });
    await setLibraryShare(f.deps, USER, { key: "ratings", value: true }, TODAY);
    expect(f.saved).toEqual({ open: null, ratings: null });
  });

  it("sem data, ligar grava verdadeiro (abre mesmo sem idade informada)", async () => {
    const f = fake(null);
    const r = await setLibraryShare(
      f.deps,
      USER,
      { key: "open", value: true },
      TODAY,
    );
    expect(f.saved).toEqual({ open: true, ratings: null });
    expect(r.ok && r.value.sharing.open).toBe(true);
  });

  it("recusa chave inválida", async () => {
    const f = fake(null);
    expect(
      await setLibraryShare(f.deps, USER, { key: "x", value: true }, TODAY),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
  });
});
