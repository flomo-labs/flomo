// Gera o pacote da extensão em extensao/dist, pronto para "Carregar sem
// compactação". FLOMO_URL troca o endereço do Flomo (para testar localmente).
//   pnpm build:extensao
//   FLOMO_URL=http://localhost:3000 pnpm build:extensao
import { build } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const flomo = new URL(process.env.FLOMO_URL ?? "https://www.flomo.com.br");
const out = path("./dist/");

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

await build({
  entryPoints: ["prime-video", "background", "popup"].map((name) =>
    path(`./src/${name}.ts`),
  ),
  bundle: true,
  format: "iife",
  target: "chrome121",
  outdir: out,
  define: { FLOMO_URL: JSON.stringify(flomo.origin) },
});

const manifest = JSON.parse(await readFile(path("./manifest.json"), "utf8"));
// O padrão de permissão do Chrome não aceita porta.
manifest.host_permissions = [`${flomo.protocol}//${flomo.hostname}/*`];
await writeFile(`${out}manifest.json`, JSON.stringify(manifest, null, 2));

// As cores são as do app: os blocos `:root` e `.dark` de globals.css.
const globals = await readFile(path("../src/app/globals.css"), "utf8");
// O bloco do tema é o que declara `color-scheme` (há outros `.dark` no arquivo).
const block = (selector) => {
  const found = globals
    .match(new RegExp(`^\\${selector} \\{\n[\\s\\S]*?^\\}`, "gm"))
    ?.find((rule) => rule.includes("color-scheme:"));
  if (!found) throw new Error(`Tema ${selector} não achado em globals.css`);
  return found;
};
await writeFile(
  `${out}tokens.css`,
  `${block(":root")}\n@media (prefers-color-scheme: dark) {\n${block(".dark").replace(".dark", ":root")}\n}\n`,
);

// O ícone de 128 é o da loja: a Chrome Web Store pede 96 de desenho e 16 de
// margem transparente de cada lado.
for (const [size, margin] of [
  [16, 0],
  [48, 0],
  [128, 16],
]) {
  const art = size - 2 * margin;
  await sharp(path("../public/icon-escuro.svg"), { density: art * 9 })
    .resize(art, art)
    .extend({
      top: margin,
      bottom: margin,
      left: margin,
      right: margin,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(`${out}icon-${size}.png`);
}
for (const file of ["popup.html", "popup.css"]) {
  await cp(path(`./${file}`), `${out}${file}`);
}
console.log(`Extensão gerada em extensao/dist para ${flomo.origin}`);
