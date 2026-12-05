// Funções puras da automação de release (#233). Sem dependências: rodam no
// Node dos workflows e nos testes (scripts/release/*.test.mjs).

const VERSION = /^\d+\.\d+\.\d+$/;

/** Versão X.Y.Z pura; a tag oficial não leva prefixo "v" (docs/versionamento.md). */
export function isOfficialVersion(value) {
  return VERSION.test(value);
}

/**
 * Trecho da versão no CHANGELOG.md (sem o título "## [X.Y.Z] - data").
 * Lança erro se a seção não existe ou está vazia.
 */
export function releaseNotes(changelog, version) {
  if (!isOfficialVersion(version)) {
    throw new Error(`A versão "${version}" não está no formato X.Y.Z.`);
  }
  const lines = changelog.split(/\r?\n/);
  // Comparação de texto (sem RegExp): a versão não precisa de escape.
  const prefix = `## [${version}]`;
  const start = lines.findIndex(
    (line) => line === prefix || line.startsWith(`${prefix} `),
  );
  if (start === -1) {
    throw new Error(`CHANGELOG.md não tem a seção [${version}].`);
  }
  const rest = lines.slice(start + 1);
  // A seção termina no próximo "## [" ou no bloco de links do rodapé.
  const end = rest.findIndex(
    (line) => /^## \[/.test(line) || /^\[[^\]]+\]: /.test(line),
  );
  const notes = (end === -1 ? rest : rest.slice(0, end)).join("\n").trim();
  if (!notes) {
    throw new Error(`A seção [${version}] do CHANGELOG.md está vazia.`);
  }
  return notes;
}

/** A tag (sem "v") precisa ser igual à versão do package.json. */
export function checkTagMatchesVersion(tag, packageVersion) {
  if (!isOfficialVersion(tag)) {
    throw new Error(`A tag "${tag}" não está no formato X.Y.Z (sem "v").`);
  }
  if (tag !== packageVersion) {
    throw new Error(
      `A tag "${tag}" não bate com a versão "${packageVersion}" do package.json.`,
    );
  }
}

const RELEASE_TITLE = /^chore(\([^)]*\))?: release\b/i;
const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/;

/**
 * Aviso (não bloqueio) quando o PR altera código em src/ sem tocar o
 * CHANGELOG.md. Ficam de fora o PR de release e quem só mexe em docs, testes
 * ou CI (nenhum arquivo de produção em src/).
 */
export function needsChangelogWarning({ files, title, headRef }) {
  if (RELEASE_TITLE.test(title ?? "") || /^release\//.test(headRef ?? "")) {
    return false;
  }
  if (files.includes("CHANGELOG.md")) return false;
  return files.some((file) => file.startsWith("src/") && !TEST_FILE.test(file));
}
