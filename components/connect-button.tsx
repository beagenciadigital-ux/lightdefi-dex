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
          {typeof window !== "undefined" && !(window as unknown as { ethereum?: unknown }).ethereum && (
            <>
              <a href={`https://metamask.app.link/dapp/${window.location.host}${window.location.pathname}`}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium hover:bg-muted">
                <Wallet size={16} className="text-primary" /> Abrir na MetaMask (celular)
              </a>
              <a href={`https://link.trustwallet.com/open_url?coin_id=20000714&url=${encodeURIComponent(window.location.href)}`}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium hover:bg-muted">
                <Wallet size={16} className="text-primary" /> Abrir na Trust Wallet (celular)
              </a>
              <a href={`https://phantom.app/ul/browse/${encodeURIComponent(window.location.href)}?ref=${encodeURIComponent(window.location.origin)}`}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium hover:bg-muted">
                <Wallet size={16} className="text-primary" /> Abrir na Phantom (celular)
              </a>
            </>
          )}
          <p className="px-3 py-2 text-xs text-muted-foreground">No celular, abra pelo app da carteira. Rede: BNB Chain.</p>
        </div>
      )}
    </div>
  );
}
