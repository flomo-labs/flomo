import { afterAll, describe, expect, it } from "vitest";
import {
  getLibraryPrivacy,
  setLibraryShare,
} from "@/domain/privacy/library-privacy";
import { saveBirthDate } from "@/domain/privacy/activity-privacy";
import { createActivityPrivacyRepository } from "./activity-privacy-repository";
import { createLibraryPrivacyRepository } from "./library-privacy-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";

// Interruptores da biblioteca (#760) pelo mesmo caminho da borda, e a
// convivência com a data de nascimento e os interruptores da atividade.
afterAll(closeTestDb);

const TODAY = "2026-12-10";

describe("privacidade da biblioteca no banco", () => {
  it("grava, lê e não mexe na data nem nos interruptores da atividade", () =>
    inRollback(async (tx) => {
      const id = await createUser(tx);
      await asUser(tx, id, async (u) => {
        await saveBirthDate(
          { privacy: createActivityPrivacyRepository(u) },
          { id },
          { birthDate: "1990-05-05" },
          TODAY,
        );
        const lib = { privacy: createLibraryPrivacyRepository(u) };
        expect((await getLibraryPrivacy(lib, { id }, TODAY)).sharing).toEqual({
          open: true,
          ratings: true,
        });
        await setLibraryShare(
          lib,
          { id },
          { key: "open", value: false },
          TODAY,
        );
        await setLibraryShare(
          lib,
          { id },
          { key: "ratings", value: false },
          TODAY,
        );
        expect((await getLibraryPrivacy(lib, { id }, TODAY)).sharing).toEqual({
          open: false,
          ratings: false,
        });
        // A data continua lá e os da atividade seguem no padrão (nulos).
        const activity = await createActivityPrivacyRepository(u).find(id);
        expect(activity).toEqual({
          birthDate: "1990-05-05",
          watched: null,
          ratings: null,
          likes: null,
          comments: null,
        });
        // Salvar a atividade depois não apaga os interruptores da biblioteca.
        await createActivityPrivacyRepository(u).save(id, {
          ...activity!,
          likes: false,
        });
        expect((await getLibraryPrivacy(lib, { id }, TODAY)).sharing).toEqual({
          open: false,
          ratings: false,
        });
      });
    }));

  it("quem não tem linha começa fechado e ligar abre sem data", () =>
    inRollback(async (tx) => {
      const id = await createUser(tx);
      await asUser(tx, id, async (u) => {
        const lib = { privacy: createLibraryPrivacyRepository(u) };
        expect(await getLibraryPrivacy(lib, { id }, TODAY)).toEqual({
          hasBirthDate: false,
          sharing: { open: false, ratings: false },
        });
        await setLibraryShare(lib, { id }, { key: "open", value: true }, TODAY);
        expect((await getLibraryPrivacy(lib, { id }, TODAY)).sharing.open).toBe(
          true,
        );
      });
    }));
});
