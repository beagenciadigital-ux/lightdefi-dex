import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";

export const metadata: Metadata = {
  title: "LightDeFi DEX — energia solar + DeFi na BNB Chain",
  description: "Troque LIGHT e outros tokens BEP-20 na BNB Chain. O Light DeFi financia usinas solares fotovoltaicas; aqui você faz swap e fornece liquidez nas pools.",
  icons: { icon: "/logo-light.png", apple: "/logo-light.png" },
  openGraph: {
    title: "LightDeFi DEX — energia solar + DeFi na BNB Chain",
    description: "Swap e liquidez do token LIGHT na BNB Chain.",
    images: ["/logo-light.png"],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <Providers>
          <Header />
          <main className="mx-auto w-full max-w-5xl px-4 pb-16">{children}</main>
          <footer className="border-t border-border py-6">
            <p className="mx-auto max-w-5xl px-4 text-center text-xs text-muted-foreground">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-light.png" alt="Light DeFi" className="mx-auto mb-2 h-10 w-10 rounded-full" />
              LightDeFi — energia solar fotovoltaica + finanças descentralizadas. Token LIGHT (BEP-20):{" "}
              <a className="font-semibold text-primary hover:underline" target="_blank" rel="noreferrer"
                href="https://bscscan.com/token/0x842668E2B9A73240aBF6532DEdC89c9c3e050C98">0x8426…0C98</a>
              {" "}· Cripto envolve risco; nada nesta página é promessa de retorno nem recomendação de investimento.
            </p>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
