import type { Metadata } from "next";
import { Sun, Zap, Droplets } from "lucide-react";
import { SwapCard } from "@/components/swap-card";
import { ShareButton } from "@/components/share-button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { pageMetadata } from "@/lib/page-metadata";
import { Reveal, Stagger, StaggerItem } from "@/components/motion";

export const metadata: Metadata = pageMetadata({
  title: "Swap de LIGHT na BNB Chain | LightDex",
  description:
    "Troque LIGHT e outros tokens BEP-20 na BNB Chain, direto da sua carteira. O Light DeFi financia usinas solares fotovoltaicas.",
  path: "/",
});

export default function HomePage() {
  return (
    <div className="flex flex-col items-center">
      <section className="py-10 text-center sm:py-14">
        <Reveal>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-light.png"
            alt="Logo oficial do Light DeFi"
            className="mx-auto mb-4 h-20 w-20 rounded-full shadow-lg motion-safe:animate-[ld-float_5s_ease-in-out_infinite]"
          />
        </Reveal>
        <Reveal delay={0.08}>
          <Badge variant="secondary" className="mb-3 px-4 py-1.5 text-sm">
            <Sun size={16} aria-hidden className="motion-safe:animate-[spin_14s_linear_infinite]" /> LightDex · Energia solar + DeFi
          </Badge>
        </Reveal>
        <Reveal delay={0.16}>
        <h1 className="mx-auto max-w-2xl text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
          Troque{" "}
          <span className="bg-gradient-to-r from-amber-700 to-orange-700 bg-clip-text text-transparent dark:from-amber-400 dark:to-orange-400">
            LIGHT
          </span>{" "}
          na BNB Chain
        </h1>
        </Reveal>
        <Reveal delay={0.24}>
        <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">
          O Light DeFi financia usinas solares fotovoltaicas no Brasil e no mundo, e os detentores do
          token participam dos resultados das usinas. Na LightDex você compra, vende e fornece liquidez do
          LIGHT direto da sua carteira, sem intermediário.
        </p>
        </Reveal>
        <Reveal delay={0.32}>
          <div className="mt-6 flex justify-center">
            <ShareButton />
          </div>
        </Reveal>
      </section>
      <SwapCard />
      <h2 className="sr-only">Como funciona</h2>
      <Stagger className="mt-12 grid w-full max-w-3xl gap-3 sm:grid-cols-3">
        {[
          { icon: Sun, title: "Token da casa", text: "LIGHT é o par padrão da LightDex: BNB → LIGHT em um clique, direto na pool oficial." },
          { icon: Zap, title: "Swap de verdade", text: "Cotação ao vivo on-chain, slippage configurável e impacto de preço antes de confirmar." },
          { icon: Droplets, title: "Liquidez", text: "Forneça liquidez nas pools e receba parte da taxa de 0,25% de cada troca." },
        ].map(({ icon: Icon, title, text }) => (
          <StaggerItem key={title} hover className="h-full">
            <Card className="group h-full gap-0 p-5 transition-shadow duration-300 hover:shadow-xl">
              <Icon
                size={24}
                aria-hidden
                className="text-primary transition-transform duration-300 group-hover:scale-125 group-hover:-rotate-6"
              />
              <h2 className="mt-2 font-extrabold">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </Card>
          </StaggerItem>
        ))}
      </Stagger>
    </div>
  );
}
