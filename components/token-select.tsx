"use client";
import { useState } from "react";
import { ChevronDown, Search, Check, Loader2 } from "lucide-react";
import { isAddress, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { TOKENS, type Token } from "@/lib/tokens";
import { erc20Abi } from "@/lib/abis";
import { fmtUsd, shortAddress } from "@/lib/format";
import { useTokenUsdPrices } from "@/lib/prices";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { motion } from "framer-motion";
import { AnimatedNumber, fadeUp, staggerContainer } from "./motion";

/** Letra do ícone com contraste >= 4,5:1 sobre a cor do token. */
function letterColor(hex: string): string {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  // Contraste vs branco (1.05/(L+.05)) vs pedra escura #1c1917 (L≈0,0085).
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.0585 ? "#ffffff" : "#1c1917";
}

export function TokenIcon({ token, size = 24 }: { token: Token; size?: number }) {
  if (token.symbol === "LIGHT") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/logo-light.png"
        alt=""
        aria-hidden
        className="shrink-0 rounded-full"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold"
      style={{ width: size, height: size, background: token.color, color: letterColor(token.color) }}
    >
      {token.symbol.slice(0, 2)}
    </span>
  );
}

/** Ícone + símbolo com pop de mola quando o token muda (inclusive no flip). */
function TokenPop({ token }: { token: Token }) {
  return (
    <motion.span
      key={token.symbol + String(token.address)}
      className="inline-flex items-center gap-2"
      initial={{ scale: 0.6, opacity: 0, y: 4 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 450, damping: 22 }}
    >
      <TokenIcon token={token} /> {token.symbol}
    </motion.span>
  );
}

export function TokenSelect({ value, onChange, exclude }: {
  value: Token; onChange: (t: Token) => void; exclude?: Token;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const prices = useTokenUsdPrices();
  const importAddress = isAddress(query.trim()) ? (query.trim() as Address) : undefined;
  const { data: imported, isLoading: importing } = useReadContracts({
    contracts: importAddress ? [
      { address: importAddress, abi: erc20Abi, functionName: "symbol" },
      { address: importAddress, abi: erc20Abi, functionName: "name" },
      { address: importAddress, abi: erc20Abi, functionName: "decimals" },
    ] : [],
    query: { enabled: !!importAddress },
  });
  const importedToken: Token | null =
    importAddress && imported?.[0]?.result && imported?.[2]?.result != null
      ? { symbol: imported[0].result as string, name: (imported[1]?.result as string) || "Token importado",
          address: importAddress, decimals: Number(imported[2].result), color: "#78716c" }
      : null;
  const importFailed = !!importAddress && !importing && !importedToken;

  const filtered = TOKENS.filter((t) =>
    t.symbol !== exclude?.symbol &&
    (t.symbol.toLowerCase().includes(query.toLowerCase()) || t.name.toLowerCase().includes(query.toLowerCase()))
  );

  function pick(t: Token) {
    onChange(t);
    setOpen(false);
    setQuery("");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="shrink-0 py-1.5 pr-2.5 pl-1.5"
          aria-label={`Selecionar token, atual ${value.symbol}`}
        >
          <TokenPop token={value} />
          <ChevronDown
            aria-hidden
            className={`text-muted-foreground transition-transform duration-300 ${open ? "rotate-180" : ""}`}
          />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Selecionar token</DialogTitle>
          <DialogDescription>
            Busque pelo nome ou cole o endereço do contrato BEP-20 pra importar.
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search
            size={18}
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar nome ou colar endereço do contrato"
            aria-label="Buscar token"
            className="pl-10"
          />
        </div>
        <motion.div
          className="space-y-1"
          role="listbox"
          aria-label="Tokens disponíveis"
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          {filtered.map((t) => {
            const selected = t.symbol === value.symbol && t.address === value.address;
            return (
              <motion.button
                key={t.symbol + t.address}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => pick(t)}
                variants={fadeUp}
                whileHover={{ x: 4 }}
                whileTap={{ scale: 0.98 }}
                className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <TokenIcon token={t} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-bold">
                    {t.symbol}
                    {t.featured && <Badge>TOKEN DA CASA</Badge>}
                    {selected && <Check size={16} aria-label="Selecionado" className="text-primary" />}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{t.name}</span>
                </span>
                {prices[t.symbol] != null ? (
                  <span className="shrink-0 text-sm font-semibold whitespace-nowrap text-muted-foreground">
                    ≈ <AnimatedNumber value={prices[t.symbol]} format={fmtUsd} />
                  </span>
                ) : (
                  <Skeleton className="h-5 w-16 shrink-0" />
                )}
              </motion.button>
            );
          })}
          {importing && (
            <p className="flex items-center gap-2 px-3 py-3 text-sm text-muted-foreground" role="status">
              <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden />
              Lendo o contrato na BNB Chain…
            </p>
          )}
          {importedToken && (
            <motion.button
              type="button"
              onClick={() => pick(importedToken)}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ x: 4 }}
              whileTap={{ scale: 0.98 }}
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-primary px-3 py-2.5 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <TokenIcon token={importedToken} size={36} />
              <span className="min-w-0 flex-1">
                <span className="font-bold">{importedToken.symbol}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {importedToken.name} · {shortAddress(importAddress!)} · tocar pra importar
                </span>
              </span>
            </motion.button>
          )}
          {importFailed && (
            <p className="px-3 py-3 text-sm text-muted-foreground" role="alert">
              Não achei um token BEP-20 nesse endereço. Confira o endereço do
              contrato na BNB Chain e cole de novo.
            </p>
          )}
          {filtered.length === 0 && !importedToken && !importing && !importFailed && (
            <p className="px-3 py-4 text-center text-sm text-muted-foreground">
              Nenhum token encontrado. Cole o endereço do contrato (BEP-20) pra importar.
            </p>
          )}
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
