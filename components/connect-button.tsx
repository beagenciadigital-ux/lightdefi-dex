"use client";
import { useEffect, useRef, useState } from "react";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { bsc } from "wagmi/chains";
import { Wallet, LogOut, AlertTriangle, Loader2, QrCode, Compass } from "lucide-react";
import { toast } from "sonner";
import { shortAddress } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { AnimatedDots, CtaLabel } from "./motion";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type InjectedInfo = { detected: boolean; name: string | null };

/**
 * Detecta carteira injetada (navegador interno da Trust/MetaMask/Phantom
 * ou extensão). A Trust nem sempre expõe window.ethereum de cara — pode
 * vir em window.trustwallet.ethereum e/ou só depois do load — então
 * confere de novo por alguns segundos e no evento ethereum#initialized.
 * Com carteira injetada, conectar é DIRETO (sem deep link de abrir app,
 * que dentro da Trust dá "Deep Link não suportado").
 */
function useInjectedWallet(): InjectedInfo {
  const [info, setInfo] = useState<InjectedInfo>({ detected: false, name: null });

  useEffect(() => {
    let cancelled = false;
    const check = (): boolean => {
      const w = window as unknown as {
        ethereum?: Record<string, unknown>;
        trustwallet?: { ethereum?: Record<string, unknown> };
        phantom?: { ethereum?: Record<string, unknown> };
      };
      const provider = w.ethereum ?? w.trustwallet?.ethereum ?? w.phantom?.ethereum;
      if (!provider) return false;
      const name =
        provider.isTrust || provider.isTrustWallet ? "Trust Wallet"
        : provider.isMetaMask ? "MetaMask"
        : provider.isPhantom ? "Phantom"
        : provider.isCoinbaseWallet ? "Coinbase Wallet"
        : null;
      if (!cancelled) setInfo({ detected: true, name });
      return true;
    };

    if (check()) return;
    const onInit = () => check();
    window.addEventListener("ethereum#initialized", onInit);
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (check() || tries >= 16) window.clearInterval(timer);
    }, 250);
    return () => {
      cancelled = true;
      window.removeEventListener("ethereum#initialized", onInit);
      window.clearInterval(timer);
    };
  }, []);

  return info;
}

function friendlyConnectError(error: Error): string {
  const msg = error.message ?? "";
  if (/reject|denied|cancel/i.test(msg)) {
    return "Conexão recusada na carteira. Toque em conectar e aprove na carteira pra continuar.";
  }
  return "Não deu pra conectar a carteira. Confira se ela está desbloqueada e tente de novo.";
}

export function ConnectButton({ block = false }: { block?: boolean }) {
  const { address, isConnected, chainId } = useAccount();
  const { connectors, connect, isPending, error: connectError } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, error: switchError } = useSwitchChain();
  const injected = useInjectedWallet();

  const lastToasted = useRef<Error | null>(null);
  useEffect(() => {
    const error = connectError ?? switchError;
    if (error && error !== lastToasted.current) {
      lastToasted.current = error;
      toast.error(friendlyConnectError(error));
    }
  }, [connectError, switchError]);

  if (isConnected && address) {
    if (chainId !== bsc.id) {
      return (
        <Button
          variant="destructive"
          className={block ? "w-full" : undefined}
          onClick={() => switchChain({ chainId: bsc.id })}
        >
          <AlertTriangle className="motion-safe:animate-pulse" /> Trocar pra BNB Chain
        </Button>
      );
    }
    return (
      <div className={`flex items-center gap-2 ${block ? "w-full justify-center" : ""}`}>
        <motion.span
          title={address}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 400, damping: 22 }}
          className="flex min-h-11 items-center rounded-full border border-input bg-card px-4 py-2 text-sm font-semibold"
        >
          {shortAddress(address)}
        </motion.span>
        <Button variant="outline" size="icon" aria-label="Desconectar carteira" onClick={() => disconnect()}>
          <LogOut />
        </Button>
      </div>
    );
  }

  const walletConnect = connectors.find((c) => c.id === "walletConnect");
  // Conectores injetados: o genérico "injected" + carteiras EIP-6963.
  const namedInjected = connectors.filter(
    (c) => c.id !== "walletConnect" && c.id !== "injected"
  );
  const genericInjected = connectors.find((c) => c.id === "injected");
  const injectedConnectors =
    namedInjected.length > 0 ? namedInjected : genericInjected ? [genericInjected] : [];
  // Carteira anunciada via EIP-6963 também conta como injetada.
  const hasInjected = injected.detected || namedInjected.length > 0;

  const label = (
    <CtaLabel stateKey={isPending ? "connecting" : "connect"}>
      {isPending ? (
        <>
          <Loader2 className="animate-spin motion-reduce:animate-none" />
          Conectando<AnimatedDots />
        </>
      ) : (
        <>
          <Wallet />
          {block ? (
            "Conectar carteira"
          ) : (
            <>
              Conectar<span className="hidden min-[420px]:inline">carteira</span>
            </>
          )}
        </>
      )}
    </CtaLabel>
  );

  // Dentro do navegador da carteira (Trust/MetaMask/Phantom): conectar
  // direto via injected, NUNCA mostrar deep link de "abrir no app".
  if (hasInjected && injectedConnectors.length === 1 && !walletConnect) {
    const connector = injectedConnectors[0];
    return (
      <Button
        disabled={isPending}
        className={block ? "w-full" : undefined}
        size={block ? "lg" : "default"}
        title={injected.name ? `Conectar com ${injected.name}` : "Conectar carteira"}
        onClick={() => connect({ connector, chainId: bsc.id })}
      >
        {label}
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          disabled={isPending}
          className={block ? "w-full" : undefined}
          size={block ? "lg" : "default"}
        >
          {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {hasInjected ? (
          <>
            {injectedConnectors.map((c) => (
              <DropdownMenuItem
                key={c.uid}
                disabled={isPending}
                onSelect={() => connect({ connector: c, chainId: bsc.id })}
              >
                <Wallet className="text-primary" />
                {c.id === "injected"
                  ? `Conectar ${injected.name ?? "carteira do navegador"}`
                  : `Conectar ${c.name}`}
              </DropdownMenuItem>
            ))}
            {walletConnect && (
              <DropdownMenuItem
                disabled={isPending}
                onSelect={() => connect({ connector: walletConnect, chainId: bsc.id })}
              >
                <QrCode className="text-primary" /> WalletConnect (QR Code ou outro app)
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuLabel>
              Você já está no navegador da carteira: conecte direto aqui. Rede: BNB Chain.
            </DropdownMenuLabel>
          </>
        ) : (
          <>
            {walletConnect && (
              <DropdownMenuItem
                disabled={isPending}
                onSelect={() => connect({ connector: walletConnect, chainId: bsc.id })}
              >
                <QrCode className="text-primary" /> WalletConnect (QR Code ou app da carteira)
              </DropdownMenuItem>
            )}
            <DropdownMenuItem asChild>
              <a href="https://metamask.app.link/dapp/dex.lightdefi.org/">
                <Wallet className="text-primary" /> Abrir na MetaMask (celular)
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a
                href={`https://phantom.app/ul/browse/${encodeURIComponent("https://dex.lightdefi.org/")}?ref=${encodeURIComponent("https://dex.lightdefi.org")}`}
              >
                <Wallet className="text-primary" /> Abrir na Phantom (celular)
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="flex items-start gap-2 text-[13px] text-foreground">
              <Compass className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                <strong>Trust Wallet:</strong> abra o app, toque em{" "}
                <strong>Descobrir</strong> e acesse{" "}
                <strong>dex.lightdefi.org</strong> — lá dentro, toque em
                Conectar carteira.
              </span>
            </DropdownMenuLabel>
            <DropdownMenuLabel>
              {walletConnect
                ? "O WalletConnect funciona em qualquer navegador. Rede: BNB Chain."
                : "Se o app não abrir, abra dex.lightdefi.org no Safari/Chrome (não dentro de outro app) e tente de novo. Rede: BNB Chain."}
            </DropdownMenuLabel>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
