"use client";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { bsc } from "wagmi/chains";
import { Wallet, LogOut, AlertTriangle } from "lucide-react";
import { shortAddress } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ConnectButton() {
  const { address, isConnected, chainId } = useAccount();
  const { connectors, connect, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const hasInjected = typeof window !== "undefined" && !!(window as unknown as { ethereum?: unknown }).ethereum;

  if (isConnected && address) {
    if (chainId !== bsc.id) {
      return (
        <Button variant="destructive" onClick={() => switchChain({ chainId: bsc.id })}>
          <AlertTriangle /> Trocar pra BNB Chain
        </Button>
      );
    }
    return (
      <div className="flex items-center gap-2">
        <span className="flex min-h-11 items-center rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold">{shortAddress(address)}</span>
        <Button variant="outline" size="icon" aria-label="Desconectar" onClick={() => disconnect()}>
          <LogOut />
        </Button>
      </div>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button disabled={isPending}>
          <Wallet /> {isPending ? "Conectando…" : "Conectar carteira"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {connectors
          .filter((c) => c.id !== "injected" || hasInjected)
          .map((c) => (
            <DropdownMenuItem key={c.uid} onSelect={() => connect({ connector: c, chainId: bsc.id })}>
              <Wallet className="text-primary" /> {c.name}
            </DropdownMenuItem>
          ))}
        {!hasInjected && typeof window !== "undefined" && (
          <>
            <DropdownMenuItem asChild>
              <a href={`https://metamask.app.link/dapp/${window.location.host}${window.location.pathname}`}>
                <Wallet className="text-primary" /> Abrir na MetaMask (celular)
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={`https://link.trustwallet.com/open_url?coin_id=20000714&url=${encodeURIComponent(window.location.href)}`}>
                <Wallet className="text-primary" /> Abrir na Trust Wallet (celular)
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={`https://phantom.app/ul/browse/${encodeURIComponent(window.location.href)}?ref=${encodeURIComponent(window.location.origin)}`}>
                <Wallet className="text-primary" /> Abrir na Phantom (celular)
              </a>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>
          Se o app não abrir, abra este site no Safari/Chrome (não dentro de outro app) e toque de novo. Rede: BNB Chain.
        </DropdownMenuLabel>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
