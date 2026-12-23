// Cabeçalhos de segurança de todas as respostas (next.config.ts).
//
// A CSP aplicada só fecha o que não depende de script: iframe de outro site
// (clickjacking), <object> e <base>. A CSP completa vai em Report-Only: o
// navegador mostra no console o que seria bloqueado, sem bloquear, até ela
// poder ser aplicada. Nonce exigiria renderização dinâmica em toda página, o
// que vai contra o Cache Components.

// Pôsteres e logos vêm direto do CDN do TMDB (`unoptimized` no <Image>). Fotos
// de perfil vêm do Google (cadastro) e do Storage do Supabase (enviadas); o
// banco só aceita essas duas origens (migration 0060).
const IMAGE_HOSTS = [
  "https://image.tmdb.org",
  "https://*.googleusercontent.com",
  "https://*.supabase.co",
];

export const ENFORCED_CSP = [
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
].join("; ");

export type CspEnvironment = "development" | "preview" | "production";

export function cspEnvironment(env: {
  NODE_ENV?: string;
  VERCEL_ENV?: string;
}): CspEnvironment {
  if (env.NODE_ENV === "development") return "development";
  return env.VERCEL_ENV === "preview" ? "preview" : "production";
}

// Verificação anti-robô (#338): o script e o iframe vêm da Cloudflare.
const TURNSTILE = "https://challenges.cloudflare.com";

// Origens da Vercel Toolbar (comentários), que a Vercel injeta só nos previews.
// Lista em vercel.com/docs/vercel-toolbar/managing-toolbar.
const TOOLBAR_SOURCES = {
  script: ["https://vercel.live"],
  style: ["https://vercel.live"],
  img: ["https://vercel.live", "https://vercel.com"],
  font: ["https://vercel.live", "https://assets.vercel.com"],
  connect: ["https://vercel.live", "wss://ws-us3.pusher.com"],
  frame: ["https://vercel.live"],
};

// Sem `form-action`: o login com Google é um POST que redireciona para fora,
// e o Chrome aplica `form-action` também ao redirecionamento.
export function reportOnlyCsp(environment: CspEnvironment): string {
  const toolbar = environment === "preview" ? TOOLBAR_SOURCES : undefined;
  const directive = (name: string, ...sources: (string | undefined)[]) =>
    [name, ...sources.filter(Boolean)].join(" ");

  return [
    "default-src 'self'",
    directive(
      "script-src",
      "'self'",
      "'unsafe-inline'",
      // Só no dev: o React usa eval para os rastros de erro, e o Vercel
      // Analytics carrega o script de depuração de outro domínio.
      ...(environment === "development"
        ? ["'unsafe-eval'", "https://va.vercel-scripts.com"]
        : []),
      TURNSTILE,
      ...(toolbar?.script ?? []),
    ),
    directive(
      "style-src",
      "'self'",
      "'unsafe-inline'",
      ...(toolbar?.style ?? []),
    ),
    directive(
      "img-src",
      "'self'",
      "data:",
      "blob:",
      ...IMAGE_HOSTS,
      ...(toolbar?.img ?? []),
    ),
    directive("font-src", "'self'", ...(toolbar?.font ?? [])),
    directive("connect-src", "'self'", ...(toolbar?.connect ?? [])),
    directive("frame-src", "'self'", TURNSTILE, ...(toolbar?.frame ?? [])),
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders(environment: CspEnvironment) {
  return [
    { key: "Content-Security-Policy", value: ENFORCED_CSP },
    {
      key: "Content-Security-Policy-Report-Only",
      value: reportOnlyCsp(environment),
    },
    // Navegadores antigos que não leem `frame-ancestors`.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
    },
    // Sem `preload`: entrar na lista dos navegadores é difícil de desfazer.
    {
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains",
    },
  ];
}
