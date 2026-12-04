// Versão atual do app: fonte única é o campo `version` do package.json, que o
// next.config.ts expõe como NEXT_PUBLIC_APP_VERSION. Back e front leem daqui.
export function currentAppVersion(): string | undefined {
  return process.env.NEXT_PUBLIC_APP_VERSION;
}
