import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signUpAndSignIn } from "./support/auth";
import { finishBirthDate } from "./support/profile";

// Estatísticas, resumo (#564): sem histórico mostra o estado vazio, e com um
// episódio assistido mostra os cartões.
test("resumo das estatísticas, vazio e com histórico", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  await signUpAndSignIn(context);
  const handle = `e2e.${randomUUID().slice(0, 8)}`;
  await page.goto("/cadastro");
  await page.getByLabel("Nome de usuário").fill(handle);
  await page.getByRole("button", { name: "Continuar" }).click();
  await finishBirthDate(page);

  await page.goto("/estatisticas");
  await expect(
    page.getByRole("heading", { level: 1, name: "Estatísticas" }),
  ).toBeVisible();
  await expect(page.getByText("Suas estatísticas aparecem aqui")).toBeVisible();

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
  await page.getByRole("button", { name: "Marcar como assistido" }).click();
  await expect(page.getByText(/^Assistido · /)).toBeVisible();

  await page.goto("/estatisticas");
  await expect(
    page.getByRole("figure", { name: /^Tempo assistido por/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("figure", { name: "Biblioteca por situação" }),
  ).toBeVisible();
  // Detalhe (#860): bloco com histórico mostra o gráfico e os gêneros, e o sem
  // histórico mostra o estado vazio.
  await page
    .getByRole("link", { name: "Ver detalhes de Episódios" })
    .click();
  await expect(page).toHaveURL(/\/estatisticas\/episodios/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Episódios" }),
  ).toBeVisible();
  await expect(
    page.getByRole("figure", { name: /^Episódios por/ }),
  ).toBeVisible();
  await expect(page.getByText("Média por dia")).toBeVisible();
  await page.goto("/estatisticas/filmes");
  await expect(page.getByText("Nada neste período")).toBeVisible();

  await page.goto("/estatisticas");
  await page.getByRole("tab", { name: "Tudo" }).click();
  await expect(page).toHaveURL(/periodo=all/);
  await expect(
    page.getByText("Suas estatísticas aparecem aqui"),
  ).toHaveCount(0);
});
