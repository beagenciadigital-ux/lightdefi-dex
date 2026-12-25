"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown, Settings2, ExternalLink, Loader2, AlertTriangle, RefreshCw,
} from "lucide-react";
import { formatUnits, parseUnits, type Address } from "viem";
import {
  useAccount, useBalance, useReadContract, useWriteContract, useWaitForTransactionReceipt,
} from "wagmi";
import { TOKENS, ROUTER_V2, POOL_FEE_BPS, swapPath, type Token } from "@/lib/tokens";
import { routerAbi, erc20Abi } from "@/lib/abis";
import {
  fmtAmount, fmtPct, fmtUsd, normalizeAmountInput, displayAmountInput, friendlyTxError,
} from "@/lib/format";
import { useTokenUsdPrices, usdValue } from "@/lib/prices";
import { TokenSelect } from "./token-select";
import { ConnectButton } from "./connect-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import {
  AnimatedCheck, AnimatedDots, AnimatedExpand, AnimatedNumber, CtaLabel,
  TxStatus, fadeUp, staggerContainer,
} from "./motion";

const BNB = TOKENS.find((t) => t.symbol === "BNB")!;
const LIGHT = TOKENS.find((t) => t.symbol === "LIGHT")!;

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
    isLoading: !!address && raw == null && (native.isLoading || erc20.isLoading),
    refetch: () => { native.refetch(); erc20.refetch(); },
  };
}

export function SwapCard() {
  const { address, isConnected } = useAccount();
  const [from, setFrom] = useState<Token>(BNB);
  const [to, setTo] = useState<Token>(LIGHT);
  const [amountIn, setAmountIn] = useState("");
  const [slippage, setSlippage] = useState(0.5);
  const [slippageText, setSlippageText] = useState("0,5");
  const [status, setStatus] = useState<Status>(null);
  // Estado animado do botão/feedback: qual transação está em andamento
  // (aprovando na carteira → confirmando na rede → sucesso com check).
  const [txKind, setTxKind] = useState<"approve" | "swap" | null>(null);
  const [pendingKind, setPendingKind] = useState<"approve" | "swap" | null>(null);
  const [successFlash, setSuccessFlash] = useState(false);
  const [flipTick, setFlipTick] = useState(0);
  const successTimer = useRef<number | null>(null);
  const panelFrom = useAnimationControls();
  const panelTo = useAnimationControls();

  const prices = useTokenUsdPrices();
  const fromBalance = useTokenBalance(from, address);
  const toBalance = useTokenBalance(to, address);

  const amountInRaw = useMemo(() => {
    try { return amountIn && Number(amountIn) > 0 ? parseUnits(amountIn, from.decimals) : 0n; }
    catch { return 0n; }
  }, [amountIn, from.decimals]);

  const path = useMemo(() => swapPath(from, to), [from, to]);
  const {
    data: amountsOut, isFetching: quoting, isError: quoteError, refetch: refetchQuote,
  } = useReadContract({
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
    if (confirmed) {
      if (txKind === "approve") {
        setStatus({ kind: "success", message: "Aprovação confirmada. Agora toque em Trocar pra concluir." });
        toast.success("Aprovação confirmada.");
      } else {
        setStatus({ kind: "success", message: "Troca confirmada na BNB Chain." });
        toast.success("Troca confirmada na BNB Chain.");
        setSuccessFlash(true);
        if (successTimer.current) window.clearTimeout(successTimer.current);
        successTimer.current = window.setTimeout(() => setSuccessFlash(false), 2600);
      }
      fromBalance.refetch(); toBalance.refetch(); refetchAllowance();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed]);
  useEffect(() => () => {
    if (successTimer.current) window.clearTimeout(successTimer.current);
  }, []);

  const insufficient = fromBalance.raw != null && amountInRaw > fromBalance.raw;
  const minOutRaw = amountOutRaw != null
    ? (amountOutRaw * BigInt(Math.round((100 - slippage) * 100))) / 10000n : 0n;

  function fail(error: unknown, action: string) {
    const message = friendlyTxError(error, action);
    setStatus({ kind: "error", message });
    toast.error(message);
  }

  async function handleApprove() {
    if (from.address === "native") return;
    setStatus(null);
    setPendingKind("approve");
    setTxKind("approve");
    setSuccessFlash(false);
    try {
      // Aprova só o valor desta troca (nada de aprovação ilimitada).
      const hash = await writeContractAsync({
        address: from.address, abi: erc20Abi, functionName: "approve",
        args: [ROUTER_V2, amountInRaw],
      });
      setTxHash(hash);
      setStatus({ kind: "info", message: "Aprovação enviada, aguardando confirmação…" });
    } catch (e) { fail(e, "a aprovação"); } finally { setPendingKind(null); }
  }

  async function handleSwap() {
    if (!address || amountInRaw === 0n || minOutRaw === 0n) return;
    setStatus(null);
    setPendingKind("swap");
    setTxKind("swap");
    setSuccessFlash(false);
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
      setTxHash(hash);
      setStatus({ kind: "info", message: "Troca enviada, aguardando confirmação…" });
    } catch (e) { fail(e, "a troca"); } finally { setPendingKind(null); }
  }

  function flip() {
    setFrom(to); setTo(from); setAmountIn(""); setStatus(null);
    setSuccessFlash(false);
    setFlipTick((t) => t + 1);
  }

  // No flip, os painéis deslizam um em direção ao outro e a seta gira.
  useEffect(() => {
    if (flipTick === 0) return;
    panelFrom.start({ y: [0, 12, 0], opacity: [1, 0.55, 1], transition: { duration: 0.38 } });
    panelTo.start({ y: [0, -12, 0], opacity: [1, 0.55, 1], transition: { duration: 0.38 } });
  }, [flipTick, panelFrom, panelTo]);

  function applySlippage(value: number) {
    setSlippage(value);
    setSlippageText(String(value).replace(".", ","));
  }
  const slippageInvalid = slippageText.trim() === "" || !(slippage >= 0.01 && slippage <= 50);

  const fromUsd = Number(amountIn) > 0 ? usdValue(from, Number(amountIn), prices) : null;
  const toUsd = amountOut != null && amountOut > 0 ? usdValue(to, amountOut, prices) : null;
  const fromBalanceUsd = usdValue(from, fromBalance.formatted, prices);
  const toBalanceUsd = usdValue(to, toBalance.formatted, prices);
  const fromUnitUsd = prices[from.symbol] ?? null;
  const minOutUsd = usdValue(to, Number(formatUnits(minOutRaw, to.decimals)), prices);
  const rate = amountOut != null && Number(amountIn) > 0 ? amountOut / Number(amountIn) : null;
  const busy = writing || confirming;
  const impactLevel =
    priceImpact == null ? null : priceImpact > 5 ? "alto" : priceImpact > 2 ? "moderado" : "baixo";

  // Chave do estado do botão principal: cada troca desliza o rótulo.
  const ctaKey = successFlash
    ? "success"
    : writing
      ? `writing-${pendingKind ?? txKind ?? "swap"}`
      : confirming
        ? `confirming-${txKind ?? "swap"}`
        : insufficient
          ? "insufficient"
          : needsApproval
            ? "approve"
            : amountInRaw === 0n
              ? "empty"
              : amountOut == null
                ? quoting
                  ? "quoting"
                  : "no-liquidity"
                : `swap-${from.symbol}-${to.symbol}`;
  const busyLabel = writing
    ? pendingKind === "approve"
      ? `Aprovando ${from.symbol} — confirme na carteira`
      : "Trocando — confirme na carteira"
    : txKind === "approve"
      ? "Confirmando aprovação"
      : "Confirmando troca";

  return (
    <motion.div
      className="w-full max-w-md"
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ type: "spring", stiffness: 260, damping: 26, delay: 0.1 }}
    >
    <Card className="w-full gap-0 p-4 shadow-xl transition-shadow duration-300 hover:shadow-2xl sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold">Swap</h2>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="secondary" size="sm" className="group" aria-label={`Configurações de slippage, atual ${fmtPct(slippage, slippage % 1 === 0 ? 0 : 1)}`}>
              <Settings2 aria-hidden className="transition-transform duration-300 group-hover:rotate-45" /> Slippage {String(slippage).replace(".", ",")}%
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end">
            <p className="mb-2 text-sm font-semibold" id="slippage-label">Slippage tolerado</p>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-labelledby="slippage-label">
              {[0.1, 0.5, 1, 3].map((v) => (
                <Button
                  key={v}
                  size="sm"
                  variant={slippage === v ? "default" : "secondary"}
                  aria-pressed={slippage === v}
                  onClick={() => applySlippage(v)}
                >
                  {String(v).replace(".", ",")}%
                </Button>
              ))}
              <span className="flex items-center gap-1">
                <Input
                  type="text"
                  inputMode="decimal"
                  value={slippageText}
                  aria-label="Slippage personalizado em %"
                  aria-invalid={slippageInvalid}
                  onChange={(e) => {
                    const normalized = normalizeAmountInput(e.target.value);
                    if (normalized == null) return;
                    setSlippageText(displayAmountInput(normalized));
                    const parsed = Number(normalized);
                    if (parsed >= 0.01 && parsed <= 50) setSlippage(parsed);
                  }}
                  className="w-20 rounded-full text-right font-bold"
                />
                <span aria-hidden>%</span>
              </span>
            </div>
            {slippageInvalid ? (
              <p className="mt-2 text-xs font-semibold text-red-700 dark:text-red-400" role="alert">
                Use um slippage entre 0,01% e 50%.
              </p>
            ) : slippage > 5 ? (
              <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-orange-700 dark:text-orange-400" role="alert">
                <AlertTriangle size={14} aria-hidden className="mt-0.5 shrink-0" />
                Slippage alto: você pode receber bem menos que o cotado. Só use se a troca estiver revertendo.
              </p>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                Se o preço mover mais que isso, a troca reverte e você não perde os tokens.
              </p>
            )}
          </PopoverContent>
        </Popover>
      </div>

      <motion.div animate={panelFrom} className="rounded-2xl bg-muted p-4 ring-ring transition-shadow hover:ring-1 focus-within:ring-2">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted-foreground">
          <label htmlFor="swap-amount-in" className="font-medium">Você paga</label>
          {isConnected && fromBalance.isLoading && <Skeleton className="h-5 w-32" />}
          {isConnected && fromBalance.formatted != null && (
            <button
              type="button"
              className="-my-2.5 inline-flex min-h-11 cursor-pointer items-center rounded-full px-2 text-right font-medium transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              aria-label={`Usar saldo máximo: ${fmtAmount(fromBalance.formatted)} ${from.symbol}`}
              onClick={() => fromBalance.raw != null && setAmountIn(formatUnits(fromBalance.raw, from.decimals))}
            >
              Saldo: <AnimatedNumber value={fromBalance.formatted} format={fmtAmount} /> {from.symbol}
              {fromBalanceUsd != null ? <> (≈ <AnimatedNumber value={fromBalanceUsd} format={fmtUsd} />)</> : ""} · MAX
            </button>
          )}
        </div>
        <div className="flex items-center gap-3">
          <input
            id="swap-amount-in"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,0"
            value={displayAmountInput(amountIn)}
            aria-invalid={insufficient}
            onChange={(e) => {
              const normalized = normalizeAmountInput(e.target.value);
              if (normalized != null) setAmountIn(normalized);
            }}
            className="min-h-11 w-full min-w-0 bg-transparent text-3xl font-extrabold outline-none placeholder:text-muted-foreground"
          />
          <TokenSelect value={from} exclude={to} onChange={setFrom} />
        </div>
        <p className="mt-1 min-h-5 text-sm text-muted-foreground">
          {insufficient
            ? <span className="font-semibold text-red-700 dark:text-red-400">Saldo insuficiente de {from.symbol}.</span>
            : fromUsd != null ? <>≈ <AnimatedNumber value={fromUsd} format={fmtUsd} /></> : "\u00a0"}
        </p>
      </motion.div>

      <div className="relative z-10 -my-3 flex justify-center">
        <Button
          size="icon"
          aria-label={`Inverter tokens: trocar ${to.symbol} por ${from.symbol}`}
          onClick={flip}
          className="border-4 border-card shadow"
        >
          <motion.span
            className="inline-flex"
            animate={{ rotate: flipTick * 180 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
          >
            <ArrowDown strokeWidth={2.5} aria-hidden />
          </motion.span>
        </Button>
      </div>

      <motion.div animate={panelTo} className="rounded-2xl bg-muted p-4 ring-ring transition-shadow hover:ring-1 focus-within:ring-2">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted-foreground">
          <span className="font-medium">
            Você recebe
            {quoting && amountInRaw > 0n && (
              <span className="ml-1 inline-flex items-center gap-1 text-primary">
                (cotando<AnimatedDots />)
                <RefreshCw size={13} aria-hidden className="animate-spin motion-reduce:animate-none" />
              </span>
            )}
          </span>
          {isConnected && toBalance.formatted != null && (
            <span className="text-right">
              Saldo: <AnimatedNumber value={toBalance.formatted} format={fmtAmount} /> {to.symbol}
              {toBalanceUsd != null ? <> (≈ <AnimatedNumber value={toBalanceUsd} format={fmtUsd} />)</> : ""}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <motion.div
            animate={quoting && amountOut != null ? { opacity: [1, 0.45, 1] } : { opacity: 1 }}
            transition={quoting && amountOut != null ? { duration: 0.9, repeat: Infinity } : { duration: 0.2 }}
            className="flex min-h-11 w-full min-w-0 items-center text-3xl font-extrabold"
          >
            {amountOut != null ? (
              <AnimatedNumber value={amountOut} format={fmtAmount} />
            ) : (
              <span className="text-muted-foreground">0,0</span>
            )}
          </motion.div>
          <TokenSelect value={to} exclude={from} onChange={setTo} />
        </div>
        <p className="mt-1 min-h-5 text-sm text-muted-foreground">
          {toUsd != null ? <>≈ <AnimatedNumber value={toUsd} format={fmtUsd} /></> : "\u00a0"}
        </p>
        <p className="mt-0.5 min-h-5 text-sm break-words text-muted-foreground">
          {rate != null ? (
            <>
              1 {from.symbol} ≈ <AnimatedNumber value={rate} format={fmtAmount} /> {to.symbol}
              {fromUnitUsd != null ? <> · 1 {from.symbol} ≈ <AnimatedNumber value={fromUnitUsd} format={fmtUsd} /></> : ""}
            </>
          ) : "\u00a0"}
        </p>
      </motion.div>

      <AnimatedExpand show={amountInRaw > 0n && quoteError && amountOut == null}>
        <div className="pt-4">
          <div className="motion-safe:animate-[ld-shake_0.45s_ease-out_0.12s_both]">
            <Alert variant="destructive">
              <AlertTriangle aria-hidden className="mt-0.5" />
              <span className="flex-1">
                Não deu pra cotar agora (rede/RPC). Confira sua conexão e tente de novo —
                sem cotação, nada é enviado.
              </span>
              <Button size="sm" variant="outline" onClick={() => refetchQuote()}>
                <RefreshCw aria-hidden /> Tentar de novo
              </Button>
            </Alert>
          </div>
        </div>
      </AnimatedExpand>

      <AnimatedExpand show={amountInRaw > 0n && amountOut != null}>
        <div className="pt-4">
          <motion.dl
            variants={staggerContainer}
            initial="hidden"
            animate="show"
            className="space-y-1.5 rounded-2xl border border-border p-3 text-sm"
          >
            <motion.div variants={fadeUp} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">
                Mínimo recebido (slippage {fmtPct(slippage, slippage % 1 === 0 ? 0 : 1)})
              </dt>
              <dd className="text-right font-semibold break-words">
                <AnimatedNumber value={Number(formatUnits(minOutRaw, to.decimals))} format={fmtAmount} /> {to.symbol}
                {minOutUsd != null ? (
                  <span className="block text-xs font-medium text-muted-foreground">
                    ≈ <AnimatedNumber value={minOutUsd} format={fmtUsd} />
                  </span>
                ) : null}
              </dd>
            </motion.div>
            <motion.div variants={fadeUp} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">
                <Tooltip>
                  <TooltipTrigger
                    type="button"
                    className="cursor-help rounded underline decoration-dotted underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    Impacto de preço
                  </TooltipTrigger>
                  <TooltipContent>
                    Quanto a sua troca move o preço da pool. Acima de 5%, considere trocar um valor menor.
                  </TooltipContent>
                </Tooltip>
              </dt>
              <dd
                className={`font-semibold ${
                  impactLevel === "alto"
                    ? "text-red-700 dark:text-red-400"
                    : impactLevel === "moderado"
                      ? "text-orange-700 dark:text-orange-400"
                      : ""
                }`}
              >
                {priceImpact != null ? (
                  <><AnimatedNumber value={priceImpact} format={(v) => fmtPct(v)} /> ({impactLevel})</>
                ) : "—"}
              </dd>
            </motion.div>
            <motion.div variants={fadeUp} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Taxa da pool</dt>
              <dd className="font-semibold">{fmtPct(POOL_FEE_BPS / 100)} por pool</dd>
            </motion.div>
            <motion.div variants={fadeUp} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Rota</dt>
              <dd className="font-semibold">
                {path.length === 2 ? `${from.symbol} → ${to.symbol}` : `${from.symbol} → WBNB → ${to.symbol}`}
              </dd>
            </motion.div>
          </motion.dl>
        </div>
      </AnimatedExpand>

      <div className="mt-4">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={isConnected ? "action" : "connect"}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            {!isConnected ? (
              <ConnectButton block />
            ) : successFlash ? (
              <Button disabled size="lg" className="w-full font-extrabold disabled:opacity-100">
                <CtaLabel stateKey={ctaKey}>
                  <AnimatedCheck size={22} /> Troca confirmada
                </CtaLabel>
              </Button>
            ) : insufficient ? (
              <Button disabled variant="secondary" size="lg" className="w-full">
                <CtaLabel stateKey={ctaKey}>
                  Saldo insuficiente de {from.symbol}
                </CtaLabel>
              </Button>
            ) : needsApproval ? (
              <Button onClick={handleApprove} disabled={busy} size="lg" className={`w-full font-extrabold ${busy ? "disabled:opacity-90" : ""}`}>
                <CtaLabel stateKey={ctaKey}>
                  {busy ? (
                    <>
                      <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />
                      {busyLabel}
                      {confirming && <AnimatedDots />}
                    </>
                  ) : (
                    <>Aprovar {from.symbol}</>
                  )}
                </CtaLabel>
              </Button>
            ) : (
              <Button
                onClick={handleSwap}
                disabled={busy || amountInRaw === 0n || amountOut == null}
                size="lg"
                className={`w-full font-extrabold ${busy ? "disabled:opacity-90" : ""}`}
              >
                <CtaLabel stateKey={ctaKey}>
                  {busy ? (
                    <>
                      <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />
                      {busyLabel}
                      {confirming && <AnimatedDots />}
                    </>
                  ) : amountInRaw === 0n ? (
                    "Digite um valor"
                  ) : amountOut == null ? (
                    quoting ? (
                      <>
                        <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />
                        Cotando<AnimatedDots />
                      </>
                    ) : (
                      "Sem liquidez pra esse par"
                    )
                  ) : (
                    `Trocar ${from.symbol} por ${to.symbol}`
                  )}
                </CtaLabel>
              </Button>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <TxStatus status={status} />
      {txHash && (
        <motion.a
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          href={`https://bscscan.com/tx/${txHash}`}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Ver transação no BscScan <ExternalLink size={14} aria-hidden />
        </motion.a>
      )}
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Liquidez das pools V2 da PancakeSwap na BNB Chain. Confira o contrato do token antes de trocar.
      </p>
    </Card>
    </motion.div>
  );
}
