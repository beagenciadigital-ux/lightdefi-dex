import type { Metadata } from "next";
import { PoolsList } from "@/components/pools-list";
import { ShareButton } from "@/components/share-button";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: "Pools de liquidez | LightDex",
  description:
    "Pools de liquidez da LightDex na BNB Chain: reservas e TVL da pool LIGHT/BNB lidos direto da rede.",
  path: "/pools/",
});

export default function PoolsPage() {
  return (
    <div className="mx-auto max-w-3xl py-10">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight">Pools de liquidez</h1>
          <p className="mt-2 text-muted-foreground">
            A pool LIGHT/BNB é a da casa. Reservas e TVL lidos direto da BNB Chain.
          </p>
        </div>
        <ShareButton className="shrink-0" />
      </div>
      <PoolsList />
    </div>
  );
}
