import { PoolsList } from "@/components/pools-list";

export default function PoolsPage() {
  return (
    <div className="mx-auto max-w-3xl py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">Pools de liquidez</h1>
      <p className="mb-6 mt-2 text-muted-foreground">
        A pool LIGHT/BNB é a da casa. Reservas e TVL lidos direto da BNB Chain.
      </p>
      <PoolsList />
    </div>
  );
}
