import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";

export const metadata: Metadata = {
  metadataBase: new URL("https://dex.lightdefi.org"),
  // Cada página define o seu título/OG via pageMetadata (lib/page-metadata.ts);
  // isto aqui é só o padrão pra rota futura sem metadata própria.
  title: {
    default: "LightDex — troque LIGHT na BNB Chain",
    template: "%s | LightDex",
  },
  description:
    "LightDex: troque LIGHT e outros tokens BEP-20 na BNB Chain. O Light DeFi financia usinas solares fotovoltaicas; aqui você faz swap e fornece liquidez nas pools.",
  icons: { icon: "/logo-light.png", apple: "/logo-light.png" },
  openGraph: {
    type: "website",
    siteName: "LightDex",
    locale: "pt_BR",
    title: "LightDex — troque LIGHT na BNB Chain",
    description: "LightDex: swap e liquidez do token LIGHT na BNB Chain.",
    images: [
      {
        url: "/logo-light.png",
        width: 200,
        height: 200,
        alt: "Logo oficial do Light DeFi",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffaf0" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0a09" },
  ],
};

/**
 * Aplica o tema salvo (ou o do sistema) ANTES da primeira pintura —
 * sem flash claro pra quem usa o celular no modo escuro.
 */
const themeScript = `(function(){try{var s=localStorage.getItem("lightdefi-theme");var d=s?s==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

const FOOTER_LINKS = [
  {
    label: "Token LIGHT no BscScan (0x8426…0C98)",
    href: "https://bscscan.com/token/0x842668E2B9A73240aBF6532DEdC89c9c3e050C98",
  },
  { label: "Auditoria CertiK do token (PDF)", href: "/certik-audit-light-defi.pdf" },
  { label: "Whitepaper (PDF)", href: "/whitepaper-light-defi.pdf" },
];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <Providers>
          <Header />
          <main className="mx-auto w-full max-w-5xl px-4 pb-16">{children}</main>
          <footer className="border-t border-border py-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto flex max-w-5xl flex-col items-center px-4 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-light.png" alt="" className="mb-3 h-10 w-10 rounded-full transition-transform duration-300 hover:rotate-[20deg] hover:scale-110" />
              <p className="max-w-xl text-sm text-muted-foreground">
                LightDex — a DEX do Light DeFi: energia solar fotovoltaica +
                finanças descentralizadas.
              </p>
              <nav
                aria-label="Documentos e contrato do token LIGHT"
                className="mt-3 flex flex-wrap items-center justify-center gap-1"
              >
                {FOOTER_LINKS.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary transition-[color,background-color,translate,scale] duration-200 hover:-translate-y-px hover:bg-accent hover:text-accent-foreground active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {link.label}
                    <ExternalLink size={14} aria-hidden />
                  </a>
                ))}
              </nav>
              <p className="mt-2 max-w-xl text-xs text-muted-foreground">
                Cripto envolve risco; nada nesta página é promessa de retorno
                nem recomendação de investimento.
              </p>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
