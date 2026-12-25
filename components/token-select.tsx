"use client";
import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { isAddress, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { TOKENS, type Token } from "@/lib/tokens";
import { erc20Abi } from "@/lib/abis";
import { fmtUsd, shortAddress } from "@/lib/format";
import { useTokenUsdPrices } from "@/lib/prices";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function TokenIcon({ token, size = 24 }: { token: Token; size?: number }) {
  if (token.symbol === "LIGHT") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src="/logo-light.png" alt="LIGHT" className="shrink-0 rounded-full" style={{ width: size, height: size }} />
    );
  }
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold text-white"
      style={{ width: size, height: size, background: token.color }}>
      {token.symbol.slice(0, 2)}
    </span>
  );
}

export function TokenSelect({ value, onChange, exclude }: {
  value: Token; onChange: (t: Token) => void; exclude?: Token;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const prices = useTokenUsdPrices();
  const importAddress = isAddress(query.trim()) ? (query.trim() as Address) : undefined;
  const { data: imported } = useReadContracts({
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

  const filtered = TOKENS.filter((t) =>
    t.symbol !== exclude?.symbol &&
    (t.symbol.toLowerCase().includes(query.toLowerCase()) || t.name.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="shrink-0 py-1.5 pl-1.5 pr-2.5" aria-label={`Selecionar token, atual ${value.symbol}`}>
          <TokenIcon token={value} /> {value.symbol} <ChevronDown className="text-muted-foreground" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Selecionar token</DialogTitle>
          <DialogDescription>Busque pelo nome ou cole o endereço do contrato BEP-20 pra importar.</DialogDescription>
        </DialogHeader>
        <div className="relative mb-3">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar nome ou colar endereço do contrato"
            aria-label="Buscar token" className="pl-10" autoFocus />
        </div>
        <div className="space-y-1">
          {filtered.map((t) => (
            <button key={t.symbol + t.address} onClick={() => { onChange(t); setOpen(false); setQuery(""); }}
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <TokenIcon token={t} size={36} />
              <span className="flex-1">
                <span className="flex items-center gap-2 font-bold">{t.symbol}
                  {t.featured && <Badge>TOKEN DA CASA</Badge>}
                </span>
                <span className="block text-xs text-muted-foreground">{t.name}</span>
              </span>
              {prices[t.symbol] != null && (
                <span className="text-sm font-semibold text-muted-foreground">≈ {fmtUsd(prices[t.symbol])}</span>
              )}
            </button>
          ))}
          {importedToken && (
            <button onClick={() => { onChange(importedToken); setOpen(false); setQuery(""); }}
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-primary px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <TokenIcon token={importedToken} size={36} />
              <span className="flex-1">
                <span className="font-bold">{importedToken.symbol}</span>
                <span className="block text-xs text-muted-foreground">{importedToken.name} · {shortAddress(importAddress!)} · importar</span>
              </span>
            </button>
          )}
          {filtered.length === 0 && !importedToken && (
            <p className="px-3 py-4 text-center text-sm text-muted-foreground">
              Nenhum token encontrado. Cole o endereço do contrato (BEP-20) pra importar.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
