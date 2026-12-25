"use client";
import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Loader2, Plus, CheckCircle2, AlertTriangle } from "lucide-react";
import { formatUnits, parseUnits, zeroAddress, type Address } from "viem";
import {
  useAccount, useBalance, useReadContract, useWriteContract, useWaitForTransactionReceipt,
} from "wagmi";
import { TOKENS, ROUTER_V2, FACTORY_V2, tokenAddress, type Token } from "@/lib/tokens";
import { routerAbi, erc20Abi, factoryAbi, pairAbi } from "@/lib/abis";
import {
  fmtAmount, fmtPct, fmtUsd, plainAmountString, normalizeAmountInput,
  displayAmountInput, friendlyTxError,
} from "@/lib/format";
import { useTokenUsdPrices, usdValue } from "@/lib/prices";
import { TokenSelect } from "./token-select";
import { ConnectButton } from "./connect-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

const bySymbol = (s: string | null, fallback: string) =>
  TOKENS.find((t) => t.symbol === s) ?? TOKENS.find((t) => t.symbol === fallback)!;

type Status = { kind: "success" | "error" | "info"; message: string } | null;

function useTokenBalance(token: Token, address?: Address) {
  const native = useBalance({ address, query: { enabled: !!address && token.address === "native" } });
  const erc20 = useReadContract({
    address: token.address === "native" ? undefined : token.address,
    abi: erc20Abi, functionName: "balanceOf", args: address ? [address] : undefined,
    query: { enabled: !!address && token.address !== "native" },
  });
  const raw = token.address === "native" ? native.data?.value : (erc20.data as bigint | undefined);
  return {
    raw,
    formatted: raw != null ? Number(formatUnits(raw, token.decimals)) : null,
    refetch: () => { native.refetch(); erc20.refetch(); },
  };
}

export function LiquidityCard() {
  const { address, isConnected } = useAccount();
  const prices = useTokenUsdPrices();
  const [tokenA, setTokenA] = useState<Token>(() => bySymbol(null, "LIGHT"));
  const [tokenB, setTokenB] = useState<Token>(() => bySymbol(null, "BNB"));
  const [amountA, setAmountA] = useState("");
  const [amountB, setAmountB] = useState("");
  const [removePct, setRemovePct] = useState(100);
  const [status, setStatus] = useState<Status>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setTokenA(bySymbol(params.get("a"), "LIGHT"));
    setTokenB(bySymbol(params.get("b"), "BNB"));
  }, []);

  const balanceA = useTokenBalance(tokenA, address);
  const balanceB = useTokenBalance(tokenB, address);

  const { data: pair, isLoading: pairLoading } = useReadContract({
    address: FACTORY_V2, abi: factoryAbi, functionName: "getPair",
    args: [tokenAddress(tokenA), tokenAddress(tokenB)],
  });
  const pairAddress = pair && pair !== zeroAddress ? (pair as Address) : undefined;
  const { data: reserves } = useReadContract({
    address: pairAddress, abi: pairAbi, functionName: "getReserves",
    query: { enabled: !!pairAddress, refetchInterval: 20_000 },
  });
  const { data: token0 } = useReadContract({
    address: pairAddress, abi: pairAbi, functionName: "token0",
    query: { enabled: !!pairAddress },
  });
  const { ratio, reserveA, reserveB, reserveRawA, reserveRawB } = useMemo(() => {
    if (!reserves || !token0) {
      return { ratio: null, reserveA: null, reserveB: null, reserveRawA: null, reserveRawB: null };
    }
    const aIs0 = (token0 as Address).toLowerCase() === tokenAddress(tokenA).toLowerCase();
    const rawA = aIs0 ? reserves[0] : reserves[1];
    const rawB = aIs0 ? reserves[1] : reserves[0];
    const rA = Number(formatUnits(rawA, tokenA.decimals));
    const rB = Number(formatUnits(rawB, tokenB.decimals));
    return {
      ratio: rA > 0 ? rB / rA : null, reserveA: rA, reserveB: rB,
      reserveRawA: rawA, reserveRawB: rawB,
    };
  }, [reserves, token0, tokenA, tokenB]);

  const { data: lpBalance, refetch: refetchLp } = useReadContract({
    address: pairAddress, abi: pairAbi, functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!pairAddress && !!address },
  });
  const { data: lpSupply } = useReadContract({
    address: pairAddress, abi: pairAbi, functionName: "totalSupply",
    query: { enabled: !!pairAddress },
  });
  const sharePct = lpBalance && lpSupply && (lpSupply as bigint) > 0n
    ? (Number(lpBalance as bigint) / Number(lpSupply as bigint)) * 100 : null;
  const amountAUsd = Number(amountA) > 0 ? usdValue(tokenA, Number(amountA), prices) : null;
  const amountBUsd = Number(amountB) > 0 ? usdValue(tokenB, Number(amountB), prices) : null;
  const totalUsd = amountAUsd != null || amountBUsd != null
    ? (amountAUsd ?? 0) + (amountBUsd ?? 0) : null;
  const unitAUsd = prices[tokenA.symbol] ?? null;
  const reserveAUsd = usdValue(tokenA, reserveA, prices);
  const reserveBUsd = usdValue(tokenB, reserveB, prices);
  const tvlUsd = reserveAUsd != null && reserveBUsd != null ? reserveAUsd + reserveBUsd : null;
  const positionUsd = sharePct != null && tvlUsd != null ? (sharePct / 100) * tvlUsd : null;
  const balanceAUsd = usdValue(tokenA, balanceA.formatted, prices);
  const balanceBUsd = usdValue(tokenB, balanceB.formatted, prices);

  const rawA = useMemo(() => { try { return amountA && Number(amountA) > 0 ? parseUnits(amountA, tokenA.decimals) : 0n; } catch { return 0n; } }, [amountA, tokenA]);
  const rawB = useMemo(() => { try { return amountB && Number(amountB) > 0 ? parseUnits(amountB, tokenB.decimals) : 0n; } catch { return 0n; } }, [amountB, tokenB]);
  const insufficientA = balanceA.raw != null && rawA > balanceA.raw;
  const insufficientB = balanceB.raw != null && rawB > balanceB.raw;

  const allowanceA = useReadContract({
    address: tokenA.address === "native" ? undefined : tokenA.address, abi: erc20Abi,
    functionName: "allowance", args: address ? [address, ROUTER_V2] : undefined,
    query: { enabled: !!address && tokenA.address !== "native" },
  });
  const allowanceB = useReadContract({
    address: tokenB.address === "native" ? undefined : tokenB.address, abi: erc20Abi,
    functionName: "allowance", args: address ? [address, ROUTER_V2] : undefined,
    query: { enabled: !!address && tokenB.address !== "native" },
  });
  const lpAllowance = useReadContract({
    address: pairAddress, abi: pairAbi, functionName: "allowance",
    args: address ? [address, ROUTER_V2] : undefined,
    query: { enabled: !!pairAddress && !!address },
  });

  const { writeContractAsync, isPending: writing } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isLoading: confirming, isSuccess: confirmed } = useWaitForTransactionReceipt({ hash: txHash });
  useEffect(() => {
    if (confirmed) {
      setStatus({ kind: "success", message: "Transação confirmada na BNB Chain." });
      toast.success("Transação confirmada na BNB Chain.");
      refetchLp(); allowanceA.refetch(); allowanceB.refetch(); lpAllowance.refetch();
      balanceA.refetch(); balanceB.refetch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed]);
  const busy = writing || confirming;
  const deadline = () => BigInt(Math.floor(Date.now() / 1000) + 20 * 60);
  const min95 = (v: bigint) => (v * 95n) / 100n;

  async function run(fn: () => Promise<`0x${string}`>, label: string, action: string) {
    setStatus(null);
    try {
      const hash = await fn();
      setTxHash(hash);
      setStatus({ kind: "info", message: `${label} enviada, aguardando confirmação…` });
    } catch (e) {
      const message = friendlyTxError(e, action);
      setStatus({ kind: "error", message });
      toast.error(message);
    }
  }

  const needApproveA = tokenA.address !== "native" && rawA > 0n &&
    (allowanceA.data == null || (allowanceA.data as bigint) < rawA);
  const needApproveB = tokenB.address !== "native" && rawB > 0n &&
    (allowanceB.data == null || (allowanceB.data as bigint) < rawB);

  async function handleAdd() {
    if (!address) return;
    if (tokenA.address === "native" || tokenB.address === "native") {
      const token = tokenA.address === "native" ? tokenB : tokenA;
      const rawToken = tokenA.address === "native" ? rawB : rawA;
      const rawEth = tokenA.address === "native" ? rawA : rawB;
      await run(() => writeContractAsync({ address: ROUTER_V2, abi: routerAbi, functionName: "addLiquidityETH",
        args: [tokenAddress(token), rawToken, min95(rawToken), min95(rawEth), address, deadline()], value: rawEth }),
        "Liquidez", "adicionar liquidez");
    } else {
      await run(() => writeContractAsync({ address: ROUTER_V2, abi: routerAbi, functionName: "addLiquidity",
        args: [tokenAddress(tokenA), tokenAddress(tokenB), rawA, rawB, min95(rawA), min95(rawB), address, deadline()] }),
        "Liquidez", "adicionar liquidez");
    }
  }

  const lpToRemove = lpBalance ? ((lpBalance as bigint) * BigInt(removePct)) / 100n : 0n;
  const needApproveLp = lpToRemove > 0n && (lpAllowance.data == null || (lpAllowance.data as bigint) < lpToRemove);
  // Mínimo de saída na remoção: 95% do esperado pelas reservas atuais
  // (nada de mínimo zero — protege contra preço movendo na confirmação).
  const expectedMin = (reserveRaw: bigint | null) =>
    reserveRaw != null && lpSupply && (lpSupply as bigint) > 0n
      ? min95((reserveRaw * lpToRemove) / (lpSupply as bigint))
      : 0n;
  async function handleRemove() {
    if (!address || lpToRemove === 0n) return;
    const minA = expectedMin(reserveRawA);
    const minB = expectedMin(reserveRawB);
    if (tokenA.address === "native" || tokenB.address === "native") {
      const token = tokenA.address === "native" ? tokenB : tokenA;
      const minToken = tokenA.address === "native" ? minB : minA;
      const minEth = tokenA.address === "native" ? minA : minB;
      await run(() => writeContractAsync({ address: ROUTER_V2, abi: routerAbi, functionName: "removeLiquidityETH",
        args: [tokenAddress(token), lpToRemove, minToken, minEth, address, deadline()] }),
        "Remoção", "remover liquidez");
    } else {
      await run(() => writeContractAsync({ address: ROUTER_V2, abi: routerAbi, functionName: "removeLiquidity",
        args: [tokenAddress(tokenA), tokenAddress(tokenB), lpToRemove, minA, minB, address, deadline()] }),
        "Remoção", "remover liquidez");
    }
  }

  const inputRow = (
    id: string, label: string, value: string, setValue: (v: string) => void,
    token: Token, setToken: (t: Token) => void, exclude: Token,
    usd: number | null, balance: ReturnType<typeof useTokenBalance>,
    balanceUsd: number | null, insufficient: boolean,
    onType?: (v: string) => void
  ) => (
    <div className="rounded-2xl bg-muted p-4 ring-ring transition-shadow focus-within:ring-2">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted-foreground">
        <label htmlFor={id} className="font-medium">{label}</label>
        {isConnected && balance.formatted != null && (
          <button
            type="button"
            className="-my-2.5 inline-flex min-h-11 cursor-pointer items-center rounded-full px-2 text-right font-medium transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label={`Usar saldo máximo: ${fmtAmount(balance.formatted)} ${token.symbol}`}
            onClick={() => {
              if (balance.raw == null) return;
              const max = formatUnits(balance.raw, token.decimals);
              setValue(max);
              onType?.(max);
            }}
          >
            Saldo: {fmtAmount(balance.formatted)} {token.symbol}
            {balanceUsd != null ? ` (≈ ${fmtUsd(balanceUsd)})` : ""} · MAX
          </button>
        )}
      </div>
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,0"
          value={displayAmountInput(value)}
          aria-invalid={insufficient}
          onChange={(e) => {
            const normalized = normalizeAmountInput(e.target.value);
            if (normalized == null) return;
            setValue(normalized);
            onType?.(normalized);
          }}
          className="min-h-11 w-full min-w-0 bg-transparent text-2xl font-extrabold outline-none placeholder:text-muted-foreground"
        />
        <TokenSelect value={token} exclude={exclude} onChange={setToken} />
      </div>
      <p className="mt-1 min-h-5 text-sm text-muted-foreground" aria-live="polite">
        {insufficient
          ? <span className="font-semibold text-red-700 dark:text-red-400">Saldo insuficiente de {token.symbol}.</span>
          : usd != null ? `≈ ${fmtUsd(usd)}` : " "}
      </p>
    </div>
  );

  return (
    <Card className="w-full max-w-md gap-0 p-4 shadow-xl sm:p-5">
      <h2 className="mb-1 text-xl font-extrabold">Liquidez</h2>
      {pairLoading ? (
        <div className="mb-4 space-y-2" role="status" aria-label="Lendo a pool na BNB Chain">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-2/3" />
        </div>
      ) : (
        <p className="mb-4 text-sm break-words text-muted-foreground">
          {pairAddress
            ? <>Pool {tokenA.symbol}/{tokenB.symbol} ativa{ratio ? <> · 1 {tokenA.symbol} ≈ {fmtAmount(ratio)} {tokenB.symbol}</> : null}
                {unitAUsd != null ? <> · 1 {tokenA.symbol} ≈ {fmtUsd(unitAUsd)}</> : null}
                {tvlUsd != null ? <> · liquidez total ≈ {fmtUsd(tvlUsd)}</> : null}.
                Você recebe tokens LP e ganha parte da taxa de 0,25% das trocas.</>
            : <>Pool {tokenA.symbol}/{tokenB.symbol} ainda não existe — adicionar liquidez cria o par e define o preço inicial.</>}
        </p>
      )}
      <div className="space-y-2">
        {inputRow("liquidity-amount-a", "Token A", amountA, setAmountA, tokenA, setTokenA, tokenB,
          amountAUsd, balanceA, balanceAUsd, insufficientA,
          (v) => { if (ratio && Number(v) > 0) setAmountB(plainAmountString(Number(v) * ratio, tokenB.decimals)); })}
        <div className="flex justify-center text-primary" aria-hidden>
          <Plus size={20} strokeWidth={2.5} />
        </div>
        {inputRow("liquidity-amount-b", "Token B", amountB, setAmountB, tokenB, setTokenB, tokenA,
          amountBUsd, balanceB, balanceBUsd, insufficientB,
          (v) => { if (ratio && Number(v) > 0) setAmountA(plainAmountString(Number(v) / ratio, tokenA.decimals)); })}
        {totalUsd != null && (
          <p className="text-center text-sm text-muted-foreground" aria-live="polite">
            Total que você vai depositar: <strong className="text-foreground">≈ {fmtUsd(totalUsd)}</strong>
          </p>
        )}
      </div>

      <div className="mt-4 space-y-2">
        {!isConnected ? (
          <ConnectButton block />
        ) : insufficientA || insufficientB ? (
          <Button disabled variant="secondary" size="lg" className="w-full">
            Saldo insuficiente de {insufficientA ? tokenA.symbol : tokenB.symbol}
          </Button>
        ) : needApproveA ? (
          <Button disabled={busy} size="lg" className="w-full font-extrabold" onClick={() => tokenA.address !== "native" && run(() =>
            writeContractAsync({ address: tokenA.address as Address, abi: erc20Abi, functionName: "approve", args: [ROUTER_V2, rawA] }),
            "Aprovação", "a aprovação")}>
            {busy && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />} Aprovar {tokenA.symbol}</Button>
        ) : needApproveB ? (
          <Button disabled={busy} size="lg" className="w-full font-extrabold" onClick={() => tokenB.address !== "native" && run(() =>
            writeContractAsync({ address: tokenB.address as Address, abi: erc20Abi, functionName: "approve", args: [ROUTER_V2, rawB] }),
            "Aprovação", "a aprovação")}>
            {busy && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />} Aprovar {tokenB.symbol}</Button>
        ) : (
          <Button disabled={busy || rawA === 0n || rawB === 0n} onClick={handleAdd} size="lg" className="w-full font-extrabold">
            {busy && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />}
            {rawA === 0n || rawB === 0n ? "Digite os dois valores" : "Adicionar liquidez"}
          </Button>
        )}
      </div>

      {isConnected && lpBalance != null && (lpBalance as bigint) > 0n && (
        <>
          <Separator className="mt-5" />
          <div className="mt-5 rounded-2xl border border-border p-4">
            <h3 className="font-bold">Sua posição</h3>
            <p className="mt-1 text-sm break-words text-muted-foreground">
              {fmtAmount(Number(formatUnits(lpBalance as bigint, 18)))} LP
              {sharePct != null ? <> · {fmtPct(sharePct, 4)} da pool</> : null}
              {positionUsd != null ? <> · vale ≈ <strong className="text-foreground">{fmtUsd(positionUsd)}</strong></> : null}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Percentual da liquidez pra remover">
              {[25, 50, 75, 100].map((v) => (
                <Button
                  key={v}
                  size="sm"
                  variant={removePct === v ? "default" : "secondary"}
                  aria-pressed={removePct === v}
                  onClick={() => setRemovePct(v)}
                >
                  {v}%
                </Button>
              ))}
            </div>
            {needApproveLp ? (
              <Button disabled={busy} variant="outline" size="lg" className="mt-3 w-full border-primary font-extrabold text-primary" onClick={() => pairAddress && run(() =>
                writeContractAsync({ address: pairAddress, abi: pairAbi, functionName: "approve", args: [ROUTER_V2, lpToRemove] }),
                "Aprovação LP", "a aprovação do LP")}>
                {busy && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />} Aprovar LP</Button>
            ) : (
              <Button disabled={busy || lpToRemove === 0n} onClick={handleRemove} variant="outline" size="lg" className="mt-3 w-full border-primary font-extrabold text-primary">
                {busy && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />} Remover {removePct}% da liquidez</Button>
            )}
          </div>
        </>
      )}

      {status && (
        <Alert variant={status.kind === "error" ? "destructive" : "default"} className="mt-3">
          {status.kind === "success" && (
            <CheckCircle2 aria-hidden className="mt-0.5 text-green-700 dark:text-green-400" />
          )}
          {status.kind === "error" && <AlertTriangle aria-hidden className="mt-0.5" />}
          <span>{status.message}</span>
        </Alert>
      )}
      {txHash && (
        <a
          href={`https://bscscan.com/tx/${txHash}`}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Ver transação no BscScan <ExternalLink size={14} aria-hidden />
        </a>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        Liquidez pode sofrer perda impermanente se os preços se moverem. Nada aqui é promessa de retorno.
      </p>
    </Card>
  );
}
