import type { Metadata } from "next";
import { LiquidityCard } from "@/components/liquidity-card";
import { ShareButton } from "@/components/share-button";
import { pageMetadata } from "@/lib/page-metadata";
import { Reveal } from "@/components/motion";

export const metadata: Metadata = pageMetadata({
  title: "Fornecer liquidez | LightDex",
  description:
    "Forneça liquidez nas pools da LightDex na BNB Chain, receba tokens LP e participe das taxas das trocas.",
  path: "/liquidity/",
});

export default function LiquidityPage() {
  return (
    <div className="flex flex-col items-center py-10">
      <Reveal className="flex flex-col items-center">
        <h1 className="mb-2 text-center text-3xl font-extrabold tracking-tight">Fornecer liquidez</h1>
        <p className="mb-4 max-w-md text-center text-muted-foreground">
          Deposite os dois tokens do par, receba tokens LP e participe das taxas das trocas.
        </p>
        <ShareButton className="mb-6" />
      </Reveal>
      <LiquidityCard />
    </div>
  );
}
