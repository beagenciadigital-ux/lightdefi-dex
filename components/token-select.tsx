"use client";
import { useState } from "react";
import { ChevronDown, Search, X, Sun } from "lucide-react";
import { isAddress, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { TOKENS, type Token } from "@/lib/tokens";
import { erc20Abi } from "@/lib/abis";
import { fmtUsd, shortAddress } from "@/lib/format";
import { useTokenUsdPrices } from "@/lib/prices";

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
    <>
      <button onClick={() => setOpen(true)}
        className="flex shrink-0 items-center gap-2 rounded-full border border-border bg-card py-1.5 pl-1.5 pr-2.5 font-bold shadow-sm hover:bg-muted">
        <TokenIcon token={value} /> {value.symbol} <ChevronDown size={16} className="text-muted-foreground" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-card p-4 shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-bold">Selecionar token</h3>
              <button aria-label="Fechar" onClick={() => setOpen(false)} className="rounded-full p-1 text-muted-foreground hover:text-foreground"><X size={20} /></button>
            </div>
            <div className="mb-3 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 py-2.5">
              <Search size={18} className="text-muted-foreground" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar nome ou colar endereço do contrato"
                className="w-full bg-transparent text-sm outline-none" />
            </div>
            <div className="space-y-1">
              {filtered.map((t) => (
                <button key={t.symbol + t.address} onClick={() => { onChange(t); setOpen(false); setQuery(""); }}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-muted">
                  <TokenIcon token={t} size={36} />
                  <span className="flex-1">
                    <span className="flex items-center gap-2 font-bold">{t.symbol}
                      {t.featured && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-extrabold text-primary-foreground">TOKEN DA CASA</span>}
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
                  className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-primary px-3 py-2.5 text-left hover:bg-muted">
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
          </div>
        </div>
      )}
    </>
  );
}
