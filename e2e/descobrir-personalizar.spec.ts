import { expect, test } from "@playwright/test";
import { signUpAndSignIn } from "./support/auth";
import { SLOW } from "./support/profile";

// Personalizar o Descobrir (#113): ocultar uma lista, ver que continua oculta
// ao recarregar e restaurar o padrão. As listas do TMDB falso vêm vazias, então
// basta o título de cada uma.
test("ocultar uma lista do Descobrir e restaurar o padrão", async ({
  context,
  page,
}) => {
  await signUpAndSignIn(context);
  await page.goto("/descobrir");
  const trending = page.getByRole("heading", { name: "Em alta" });
  await expect(trending).toBeVisible({ timeout: SLOW });

  await page.getByRole("button", { name: "Personalizar" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("switch", { name: "Mostrar Em alta" }).click();
  await dialog.getByRole("button", { name: "Concluir" }).click();
  await expect(dialog).toBeHidden({ timeout: SLOW });
  await expect(trending).toBeHidden({ timeout: SLOW });

  await page.reload();
  await expect(page.getByRole("heading", { name: "Nos cinemas" })).toBeVisible({
    timeout: SLOW,
  });
  await expect(trending).toBeHidden();

  await page.getByRole("button", { name: "Personalizar" }).click();
  await dialog.getByRole("button", { name: "Restaurar padrão" }).click();
  await dialog.getByRole("button", { name: "Concluir" }).click();
  await expect(trending).toBeVisible({ timeout: SLOW });
});
