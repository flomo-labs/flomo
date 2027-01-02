import type { Metadata, Viewport } from "next";
import { Archivo, Geist_Mono, Inter, Roboto } from "next/font/google";
import { getTranslations } from "next-intl/server";
import { SiteAnalytics } from "@/components/analytics/site-analytics";
import { ScrollToTopButton } from "@/components/scroll-to-top-button";
import { SiteFooter } from "@/components/site-footer";
import { ThemeScript } from "@/components/theme/theme-script";
import { Toaster } from "@/components/ui/sonner";
import { resolveMetadataBase, sharePreview } from "@/lib/share-preview";
import { cn } from "@/lib/utils";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Só para o nome da marca (Logo): Archivo ExtraBold com o eixo de largura,
// usado a 125% (Expanded). Decisão #556.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

// Só para o botão do Google, que pede Roboto Medium. Sem preload: só a tela de
// entrada usa, e o download antecipado disputa banda com o LCP das demais.
const roboto = Roboto({
  variable: "--font-roboto",
  preload: false,
  subsets: ["latin"],
  weight: "500",
});

// Nenhuma tela usa a fonte mono hoje: sem preload, carrega só se aparecer.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  preload: false,
  subsets: ["latin"],
});

const SITE_DESCRIPTION =
  "Acompanhe filmes e séries, avalie e compartilhe com amigos.";

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: "Flomo",
  description: SITE_DESCRIPTION,
  // Preview ao compartilhar o link: imagem de marca fixa em todas as páginas
  // (a do título troca pelo pôster, em titulo/[id]).
  ...sharePreview({ title: "Flomo", description: SITE_DESCRIPTION }),
  // Ícone da aba por tema do navegador/dispositivo. O favicon.ico e o
  // apple-icon.png (src/app/) ficam como reserva, na versão do modo claro.
  icons: {
    icon: [
      { url: "/icon-claro.svg", type: "image/svg+xml", media: "(prefers-color-scheme: light)" },
      { url: "/icon-escuro.svg", type: "image/svg+xml", media: "(prefers-color-scheme: dark)" },
    ],
    // Declarado aqui porque `icons` na metadata faz o Next ignorar o
    // apple-icon.png da convenção de arquivos: sem isto, o iPhone perde o ícone.
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

// Deixa a barra inferior usar a área segura do iPhone (env(safe-area-inset-bottom)).
export const viewport: Viewport = { viewportFit: "cover" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const t = await getTranslations("Title");
  return (
    <html
      lang="pt-BR"
      // O script do tema troca a classe `dark` antes da hidratação.
      suppressHydrationWarning
      className={cn(
        "h-full antialiased font-sans",
        inter.variable,
        geistMono.variable,
        roboto.variable,
        archivo.variable,
      )}
    >
      <body className="min-h-full flex flex-col">
        <ThemeScript />
        {children}
        <SiteFooter />
        <ScrollToTopButton label={t("backToTop")} />
        <Toaster />
        <SiteAnalytics />
      </body>
    </html>
  );
}
