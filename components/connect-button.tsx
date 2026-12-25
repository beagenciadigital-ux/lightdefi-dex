"use client";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { bsc } from "wagmi/chains";
import { Wallet, LogOut, AlertTriangle } from "lucide-react";
import { shortAddress } from "@/lib/format";
import { useState } from "react";

export function ConnectButton() {
  const { address, isConnected, chainId } = useAccount();
  const { connectors, connect, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const [open, setOpen] = useState(false);

  if (isConnected && address) {
    if (chainId !== bsc.id) {
      return (
        <button onClick={() => switchChain({ chainId: bsc.id })}
          className="flex items-center gap-2 rounded-full bg-red-500 px-4 py-2 text-sm font-semibold text-white">
          <AlertTriangle size={16} /> Trocar pra BNB Chain
        </button>
      );
    }
    return (
      <div className="flex items-center gap-2">
        <span className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold">{shortAddress(address)}</span>
        <button aria-label="Desconectar" onClick={() => disconnect()}
          className="rounded-full border border-border bg-card p-2 text-muted-foreground hover:text-foreground">
          <LogOut size={16} />
        </button>
      </div>
    );
  }
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} disabled={isPending}
        className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow-sm disabled:opacity-60">
        <Wallet size={16} /> {isPending ? "Conectando…" : "Conectar carteira"}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-border bg-card p-2 shadow-xl">
          {connectors.map((c) => (
            <button key={c.uid} onClick={() => { connect({ connector: c, chainId: bsc.id }); setOpen(false); }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium hover:bg-muted">
              <Wallet size={16} className="text-primary" /> {c.name}
            </button>
          ))}
          <p className="px-3 py-2 text-xs text-muted-foreground">MetaMask, Trust Wallet e carteiras injetadas. Rede: BNB Chain.</p>
        </div>
      )}
    </div>
  );
}
