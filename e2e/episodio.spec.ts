import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signUpAndSignIn } from "./support/auth";

// Tela de episódio (#561): abrir pelo título, marcar como visto e comentar.
test("abre o episódio, marca como visto e comenta", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  await signUpAndSignIn(context);
  const handle = `e2e.${randomUUID().slice(0, 8)}`;
  await page.goto("/cadastro");
  await page.getByLabel("Nome de usuário").fill(handle);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).not.toHaveURL(/\/cadastro/);

  await page.goto("/buscar?q=flomo");
  await page
    .getByRole("link", { name: /Série de Teste do Flomo/ })
    .first()
    .click();
  await page.getByRole("link", { name: "Episódio 1", exact: true }).click();
  await expect(page).toHaveURL(/\/episodio\//);
  await expect(
    page.getByRole("heading", { level: 1, name: "Episódio 1" }),
  ).toBeVisible();
  await expect(page.getByText("Ainda não visto")).toBeVisible();

  await page.getByRole("button", { name: "Marcar como assistido" }).click();
  await expect(page.getByRole("button", { name: "Desmarcar" })).toBeVisible();
  await expect(page.getByText(/^Visto em /)).toBeVisible();

  const section = page.getByRole("region", { name: "Comentários" });
  const box = section.getByRole("textbox", { name: "Seu comentário" });
  await expect(box).toBeEnabled({ timeout: 15_000 });
  await box.fill("Comentário do episódio no E2E.");
  await section.getByRole("button", { name: "Comentar" }).click();
  await expect(section.getByText("Comentário do episódio no E2E.")).toBeVisible(
    { timeout: 15_000 },
  );
});
