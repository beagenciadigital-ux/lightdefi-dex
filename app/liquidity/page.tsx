import { LiquidityCard } from "@/components/liquidity-card";

export default function LiquidityPage() {
  return (
    <div className="flex flex-col items-center py-10">
      <h1 className="mb-2 text-center text-3xl font-extrabold tracking-tight">Fornecer liquidez</h1>
      <p className="mb-6 max-w-md text-center text-muted-foreground">
        Deposite os dois tokens do par, receba tokens LP e participe das taxas das trocas.
      </p>
      <LiquidityCard />
    </div>
  );
}
