"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, Settings2, ExternalLink, Loader2, CheckCircle2 } from "lucide-react";
import { formatUnits, parseUnits, maxUint256, type Address } from "viem";
import { useAccount, useBalance, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { TOKENS, ROUTER_V2, POOL_FEE_BPS, swapPath, tokenAddress, type Token } from "@/lib/tokens";
import { routerAbi, erc20Abi } from "@/lib/abis";
import { fmtAmount, fmtPct, fmtUsd } from "@/lib/format";
import { useTokenUsdPrices, usdValue } from "@/lib/prices";
import { TokenSelect } from "./token-select";
import { ConnectButton } from "./connect-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";

const BNB = TOKENS.find((t) => t.symbol === "BNB")!;
const LIGHT = TOKENS.find((t) => t.symbol === "LIGHT")!;

function useTokenBalance(token: Token, address?: Address) {
  const native = useBalance({ address, query: { enabled: !!address && token.address === "native" } });
  const erc20 = useReadContract({
    address: token.address === "native" ? undefined : token.address,
    abi: erc20Abi, functionName: "balanceOf", args: address ? [address] : undefined,
    query: { enabled: !!address && token.address !== "native" },
  });
  const raw = token.address === "native" ? native.data?.value : (erc20.data as bigint | undefined);
  return { raw, formatted: raw != null ? Number(formatUnits(raw, token.decimals)) : null,
           refetch: () => { native.refetch(); erc20.refetch(); } };
}

export function SwapCard() {
  const { address, isConnected } = useAccount();
  const [from, setFrom] = useState<Token>(BNB);
  const [to, setTo] = useState<Token>(LIGHT);
  const [amountIn, setAmountIn] = useState("");
  const [slippage, setSlippage] = useState(0.5);
  const [status, setStatus] = useState<string | null>(null);

  const prices = useTokenUsdPrices();
  const fromBalance = useTokenBalance(from, address);
  const toBalance = useTokenBalance(to, address);

  const amountInRaw = useMemo(() => {
    try { return amountIn && Number(amountIn) > 0 ? parseUnits(amountIn, from.decimals) : 0n; }
    catch { return 0n; }
  }, [amountIn, from.decimals]);

  const path = useMemo(() => swapPath(from, to), [from, to]);
  const { data: amountsOut, isFetching: quoting } = useReadContract({
    address: ROUTER_V2, abi: routerAbi, functionName: "getAmountsOut",
    args: amountInRaw > 0n ? [amountInRaw, path] : undefined,
    query: { enabled: amountInRaw > 0n, refetchInterval: 15_000, retry: 1 },
  });
  const amountOutRaw = amountsOut ? amountsOut[amountsOut.length - 1] : undefined;
  const amountOut = amountOutRaw != null ? Number(formatUnits(amountOutRaw, to.decimals)) : null;

  // Impacto de preço: compara a cotação do valor cheio com a de 0,1% do valor (preço marginal).
  const smallIn = amountInRaw / 1000n;
  const { data: smallOut } = useReadContract({
    address: ROUTER_V2, abi: routerAbi, functionName: "getAmountsOut",
    args: smallIn > 0n ? [smallIn, path] : undefined,
    query: { enabled: smallIn > 0n, retry: 1 },
  });
  const priceImpact = useMemo(() => {
    if (!amountsOut || !smallOut || amountInRaw === 0n || smallIn === 0n) return null;
    const fullRate = Number(amountsOut[amountsOut.length - 1]) / Number(amountInRaw);
    const marginalRate = Number(smallOut[smallOut.length - 1]) / Number(smallIn);
    if (!marginalRate) return null;
    return Math.max(0, (1 - fullRate / marginalRate) * 100);
  }, [amountsOut, smallOut, amountInRaw, smallIn]);

  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: from.address === "native" ? undefined : from.address,
    abi: erc20Abi, functionName: "allowance",
    args: address ? [address, ROUTER_V2] : undefined,
    query: { enabled: !!address && from.address !== "native" },
  });
  const needsApproval = from.address !== "native" && amountInRaw > 0n &&
    (allowance == null || (allowance as bigint) < amountInRaw);

  const { writeContractAsync, isPending: writing } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isLoading: confirming, isSuccess: confirmed } = useWaitForTransactionReceipt({ hash: txHash });
  useEffect(() => {
    if (confirmed) { setStatus("Troca confirmada na BNB Chain."); toast.success("Troca confirmada na BNB Chain."); fromBalance.refetch(); toBalance.refetch(); refetchAllowance(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed]);

  const insufficient = fromBalance.raw != null && amountInRaw > fromBalance.raw;
  const minOutRaw = amountOutRaw != null
    ? (amountOutRaw * BigInt(Math.round((100 - slippage) * 100))) / 10000n : 0n;

  async function handleApprove() {
    if (from.address === "native") return;
    setStatus(null);
    try {
      const hash = await writeContractAsync({ address: from.address, abi: erc20Abi, functionName: "approve", args: [ROUTER_V2, maxUint256] });
      setTxHash(hash); setStatus("Aprovação enviada, aguardando confirmação…");
    } catch (e) { const m = e instanceof Error ? e.message.split("\n")[0] : "Aprovação recusada."; setStatus(m); toast.error(m); }
  }

  async function handleSwap() {
    if (!address || amountInRaw === 0n || minOutRaw === 0n) return;
    setStatus(null);
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 20 * 60);
    try {
      let hash: `0x${string}`;
      if (from.address === "native") {
        hash = await writeContractAsync({ address: ROUTER_V2, abi: routerAbi, functionName: "swapExactETHForTokens",
          args: [minOutRaw, path, address, deadline], value: amountInRaw });
      } else if (to.address === "native") {
        hash = await writeContractAsync({ address: ROUTER_V2, abi: routerAbi, functionName: "swapExactTokensForETH",
          args: [amountInRaw, minOutRaw, path, address, deadline] });
      } else {
        hash = await writeContractAsync({ address: ROUTER_V2, abi: routerAbi, functionName: "swapExactTokensForTokens",
          args: [amountInRaw, minOutRaw, path, address, deadline] });
      }
      setTxHash(hash); setStatus("Troca enviada, aguardando confirmação…");
    } catch (e) { const m = e instanceof Error ? e.message.split("\n")[0] : "Troca recusada."; setStatus(m); toast.error(m); }
  }

  function flip() { setFrom(to); setTo(from); setAmountIn(""); }
  const fromUsd = Number(amountIn) > 0 ? usdValue(from, Number(amountIn), prices) : null;
  const toUsd = amountOut != null && amountOut > 0 ? usdValue(to, amountOut, prices) : null;
  const fromBalanceUsd = usdValue(from, fromBalance.formatted, prices);
  const toBalanceUsd = usdValue(to, toBalance.formatted, prices);
  const fromUnitUsd = prices[from.symbol] ?? null;
  const minOutUsd = usdValue(to, Number(formatUnits(minOutRaw, to.decimals)), prices);
  const rate = amountOut != null && Number(amountIn) > 0 ? amountOut / Number(amountIn) : null;
  const busy = writing || confirming;

  return (
    <Card className="w-full max-w-md p-4 shadow-xl sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-extrabold">Swap</h2>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="secondary" size="sm" aria-label="Configurações de slippage">
              <Settings2 /> Slippage {String(slippage).replace(".", ",")}%
            </Button>
          </PopoverTrigger>
          <PopoverContent>
            <p className="mb-2 text-sm font-semibold">Slippage tolerado</p>
            <div className="flex flex-wrap items-center gap-2">
              {[0.1, 0.5, 1, 3].map((v) => (
                <Button key={v} size="sm" variant={slippage === v ? "default" : "secondary"} onClick={() => setSlippage(v)}>
                  {String(v).replace(".", ",")}%
                </Button>
              ))}
              <span className="flex items-center gap-1">
                <Input type="number" min="0.01" step="0.1" value={slippage} aria-label="Slippage personalizado em %"
                  onChange={(e) => setSlippage(Math.max(0.01, Number(e.target.value) || 0.5))}
                  className="min-h-9 w-20 rounded-full text-right font-bold" />%
              </span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Se o preço mover mais que isso, a troca reverte e você não perde os tokens.</p>
          </PopoverContent>
        </Popover>
      </div>

      <div className="rounded-2xl bg-muted p-4">
        <div className="mb-1 flex items-center justify-between text-sm text-muted-foreground">
          <span>Você paga</span>
          {isConnected && fromBalance.formatted != null && (
            <button className="font-medium hover:text-foreground"
              onClick={() => fromBalance.raw != null && setAmountIn(formatUnits(fromBalance.raw, from.decimals))}>
              Saldo: {fmtAmount(fromBalance.formatted)} {from.symbol}
              {fromBalanceUsd != null ? ` (≈ ${fmtUsd(fromBalanceUsd)})` : ""} · MAX
            </button>
          )}
        </div>
        <div className="flex items-center gap-3">
          <input type="number" inputMode="decimal" min="0" placeholder="0,0" value={amountIn}
            onChange={(e) => setAmountIn(e.target.value)}
            className="w-full min-w-0 bg-transparent text-3xl font-extrabold outline-none placeholder:text-muted-foreground/50" />
          <TokenSelect value={from} exclude={to} onChange={setFrom} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{fromUsd != null ? `≈ ${fmtUsd(fromUsd)}` : " "}</p>
      </div>

      <div className="relative z-10 -my-3 flex justify-center">
        <Button size="icon" aria-label="Inverter tokens" onClick={flip}
          className="border-4 border-card shadow transition-transform duration-300 hover:rotate-180 motion-reduce:transition-none motion-reduce:hover:rotate-0">
          <ArrowDown strokeWidth={2.5} />
        </Button>
      </div>

      <div className="rounded-2xl bg-muted p-4">
        <div className="mb-1 flex items-center justify-between text-sm text-muted-foreground">
          <span>Você recebe {quoting && amountInRaw > 0n ? "(cotando…)" : ""}</span>
          {isConnected && toBalance.formatted != null && (
            <span>Saldo: {fmtAmount(toBalance.formatted)} {to.symbol}
              {toBalanceUsd != null ? ` (≈ ${fmtUsd(toBalanceUsd)})` : ""}</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <input readOnly placeholder="0,0" value={amountOut != null ? fmtAmount(amountOut) : ""}
            className="w-full min-w-0 bg-transparent text-3xl font-extrabold outline-none placeholder:text-muted-foreground/50" />
          <TokenSelect value={to} exclude={from} onChange={setTo} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {toUsd != null ? `≈ ${fmtUsd(toUsd)}` : " "}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {rate != null
            ? `1 ${from.symbol} ≈ ${fmtAmount(rate)} ${to.symbol}` +
              (fromUnitUsd != null ? ` · 1 ${from.symbol} ≈ ${fmtUsd(fromUnitUsd)}` : "")
            : " "}
        </p>
      </div>

      {amountInRaw > 0n && amountOut != null && (
        <dl className="mt-4 space-y-1.5 rounded-2xl border border-border p-3 text-sm">
          <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Mínimo recebido (slippage {fmtPct(slippage, slippage % 1 === 0 ? 0 : 1)})</dt>
            <dd className="text-right font-semibold">{fmtAmount(Number(formatUnits(minOutRaw, to.decimals)))} {to.symbol}
              {minOutUsd != null ? <span className="block text-xs font-medium text-muted-foreground">≈ {fmtUsd(minOutUsd)}</span> : null}</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">
            <Tooltip><TooltipTrigger className="cursor-help underline decoration-dotted underline-offset-2">Impacto de preço</TooltipTrigger>
            <TooltipContent>Quanto a sua troca move o preço da pool. Acima de 5%, considere trocar um valor menor.</TooltipContent></Tooltip></dt>
            <dd className={`font-semibold ${priceImpact != null && priceImpact > 5 ? "text-red-500" : priceImpact != null && priceImpact > 2 ? "text-orange-500" : ""}`}>
              {priceImpact != null ? fmtPct(priceImpact) : "—"}</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Taxa da pool</dt>
            <dd className="font-semibold">{fmtPct(POOL_FEE_BPS / 100)} por pool</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Rota</dt>
            <dd className="font-semibold">{path.length === 2 ? `${from.symbol} → ${to.symbol}` : `${from.symbol} → WBNB → ${to.symbol}`}</dd></div>
        </dl>
      )}

      <div className="mt-4">
        {!isConnected ? (
          <div className="flex justify-center"><ConnectButton /></div>
        ) : insufficient ? (
          <Button disabled variant="secondary" size="lg" className="w-full">Saldo insuficiente de {from.symbol}</Button>
        ) : needsApproval ? (
          <Button onClick={handleApprove} disabled={busy} size="lg" className="w-full font-extrabold">
            {busy && <Loader2 className="animate-spin" />} Aprovar {from.symbol}
          </Button>
        ) : (
          <Button onClick={handleSwap} disabled={busy || amountInRaw === 0n || amountOut == null} size="lg" className="w-full font-extrabold">
            {busy && <Loader2 className="animate-spin" />}
            {amountInRaw === 0n ? "Digite um valor" : amountOut == null ? "Sem liquidez pra esse par" : `Trocar ${from.symbol} por ${to.symbol}`}
          </Button>
        )}
      </div>

      {status && (
        <Alert className="mt-3">
          {confirmed && <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-green-600 dark:text-green-400" />}<span>{status}</span>
        </Alert>
      )}
      {txHash && (
        <a href={`https://bscscan.com/tx/${txHash}`} target="_blank" rel="noreferrer"
          className="mt-2 flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          Ver transação no BscScan <ExternalLink size={14} />
        </a>
      )}
      <p className="mt-4 text-center text-xs text-muted-foreground">
        Liquidez das pools V2 da PancakeSwap na BNB Chain. Confira o contrato do token antes de trocar.
      </p>
    </Card>
  );
}
