import { expect, test } from "@playwright/test";
import { signUpAndSignIn } from "./support/auth";
import { seedUpcomingMovie } from "./support/upcoming-seed";

// Aba "Em breve" de Seguintes (#741).

test("lista o lançamento da biblioteca", async ({ context, page }) => {
  const { userId } = await signUpAndSignIn(context);
  const title = await seedUpcomingMovie(userId);
  await page.goto("/seguintes");
  await page.getByRole("tab", { name: "Em breve" }).click();
  await expect(page.getByRole("heading", { name: "Mais tarde" })).toBeVisible();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});

test("o calendário abre no dia de hoje e muda de mês", async ({
  context,
  page,
}) => {
  const { userId } = await signUpAndSignIn(context);
  await seedUpcomingMovie(userId);
  await page.goto("/seguintes");
  await page.getByRole("tab", { name: "Em breve" }).click();
  await page.getByRole("tab", { name: "Calendário" }).click();
  await expect(page.getByText("Nada previsto neste dia.")).toBeVisible();
  const day = page.getByRole("heading", { level: 2 });
  const before = await day.textContent();
  await page.getByRole("button", { name: "Ir para o próximo mês" }).click();
  await expect(day).not.toHaveText(before ?? "");
});
