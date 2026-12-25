import { expect, test } from "@playwright/test";
import { signUpAndSignIn } from "./support/auth";
import { seedUpcomingMovie } from "./support/upcoming-seed";

// Aba "Em breve" de Seguintes (#741), atrás da chave `calendario`.

test("sem a chave, a aba fica desabilitada", async ({ context, page }) => {
  await signUpAndSignIn(context);
  await page.goto("/seguintes");
  await expect(page.getByRole("tab", { name: "Em breve" })).toBeDisabled();
});

test("com a chave, lista o lançamento da biblioteca", async ({
  context,
  page,
}) => {
  const { userId } = await signUpAndSignIn(context);
  const title = await seedUpcomingMovie(userId);
  await page.goto("/seguintes");
  await page.getByRole("tab", { name: "Em breve" }).click();
  await expect(page.getByRole("heading", { name: "Mais tarde" })).toBeVisible();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});
