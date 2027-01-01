import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { version } from "./package.json";
import { cspEnvironment, securityHeaders } from "./src/lib/security-headers";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  // Fonte única da versão do produto: o campo "version" do package.json.
  env: { NEXT_PUBLIC_APP_VERSION: version },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders(cspEnvironment(process.env)),
      },
    ];
  },
  // A imagem do Rewatch (#1023) lê as insígnias do disco.
  outputFileTracingIncludes: {
    "/api/rewatch-card": ["./public/insignias/**/*-768.webp"],
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Tela já visitada fica 30 s no navegador: voltar a ela não refaz a busca
  // no servidor nem mostra esqueleto. Ações que gravam dados chamam
  // revalidatePath, que invalida esse cache na hora (ver app/_library/actions).
  experimental: { staleTimes: { dynamic: 30 } },
  // Perfil em /@handle. Pastas com @ são slots no App Router, então a página
  // mora em /perfil/[handle] e o endereço curto é reescrito para ela.
  async rewrites() {
    return [
      { source: "/@:handle", destination: "/perfil/:handle" },
      {
        source: "/@:handle/:list(seguidores|seguindo|biblioteca|medalhas)",
        destination: "/perfil/:handle/:list",
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
