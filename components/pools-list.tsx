"use client";
import Link from "next/link";
import { Sun, ExternalLink, Plus, AlertTriangle, RefreshCw } from "lucide-react";
import { formatUnits, zeroAddress, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { TOKENS, FACTORY_V2, tokenAddress, type Token } from "@/lib/tokens";
import { factoryAbi, pairAbi } from "@/lib/abis";
import { fmtAmount, fmtUsd } from "@/lib/format";
import { useTokenUsdPrices } from "@/lib/prices";
import { TokenIcon } from "./token-select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { AnimatedNumber, fadeUp, staggerContainer } from "./motion";

const bySymbol = (s: string) => TOKENS.find((t) => t.symbol === s)!;
const FEATURED: [Token, Token][] = [
  [bySymbol("LIGHT"), bySymbol("BNB")],
  [bySymbol("BNB"), bySymbol("USDT")],
  [bySymbol("CAKE"), bySymbol("BNB")],
  [bySymbol("BTCB"), bySymbol("BNB")],
  [bySymbol("ETH"), bySymbol("BNB")],
  [bySymbol("USDT"), bySymbol("USDC")],
];

export function PoolsList() {
  const prices = useTokenUsdPrices();
  const {
    data: pairAddresses, isLoading: pairsLoading, isError: pairsError, refetch: refetchPairs,
  } = useReadContracts({
    contracts: FEATURED.map(([a, b]) => ({
      address: FACTORY_V2, abi: factoryAbi, functionName: "getPair" as const,
      args: [tokenAddress(a), tokenAddress(b)] as const,
    })),
    query: { retry: 1 },
  });
  const pairs = FEATURED.map(([a, b], i) => ({
    a, b,
    pair: pairAddresses?.[i]?.result as Address | undefined,
    // Multicall com allowFailure: RPC fora do ar vira status "failure"
    // por item — não pode ser confundido com "pool não criada".
    readFailed: pairAddresses?.[i]?.status === "failure",
  }));
  const allReadsFailed =
    !!pairAddresses && pairs.every((p) => p.readFailed);
  const { data: reservesData } = useReadContracts({
    contracts: pairs.flatMap((p) =>
      p.pair && p.pair !== zeroAddress
        ? [{ address: p.pair, abi: pairAbi, functionName: "getReserves" as const },
           { address: p.pair, abi: pairAbi, functionName: "token0" as const }]
        : []),
    query: { enabled: pairs.some((p) => p.pair && p.pair !== zeroAddress), refetchInterval: 30_000 },
  });

  let cursor = 0;
  const rows = pairs.map((p) => {
    if (!p.pair || p.pair === zeroAddress) return { ...p, exists: false as const };
    const reserves = reservesData?.[cursor]?.result as readonly [bigint, bigint, number] | undefined;
    const token0 = reservesData?.[cursor + 1]?.result as Address | undefined;
    cursor += 2;
    if (!reserves || !token0) return { ...p, exists: true as const, loading: true };
    const aIsToken0 = token0.toLowerCase() === tokenAddress(p.a).toLowerCase();
    const reserveA = Number(formatUnits(aIsToken0 ? reserves[0] : reserves[1], p.a.decimals));
    const reserveB = Number(formatUnits(aIsToken0 ? reserves[1] : reserves[0], p.b.decimals));
    // Preço em dólar por símbolo; o do LIGHT já vem derivado da pool LIGHT/WBNB.
    const priceA = prices[p.a.symbol];
    const priceB = prices[p.b.symbol];
    const derivedA = !priceA && priceB && reserveA > 0 ? (reserveB * priceB) / reserveA : priceA;
    const derivedB = !priceB && priceA && reserveB > 0 ? (reserveA * priceA) / reserveB : priceB;
    const reserveAUsd = derivedA ? reserveA * derivedA : null;
    const reserveBUsd = derivedB ? reserveB * derivedB : null;
    const tvl = reserveAUsd != null && reserveBUsd != null ? reserveAUsd + reserveBUsd : null;
    return { ...p, exists: true as const, reserveA, reserveB, tvl,
             priceA: derivedA ?? null, priceB: derivedB ?? null, reserveAUsd, reserveBUsd };
  });

  if ((pairsError && !pairAddresses) || allReadsFailed) {
    return (
      <div className="motion-safe:animate-[ld-fade-in_0.3s_ease-out,ld-shake_0.45s_ease-out_0.12s_both]">
      <Alert variant="destructive">
        <AlertTriangle aria-hidden className="mt-0.5" />
        <span className="flex-1">
          Não deu pra ler as pools na BNB Chain agora (rede/RPC). Confira sua
          conexão e tente de novo.
        </span>
        <Button size="sm" variant="outline" onClick={() => refetchPairs()}>
          <RefreshCw aria-hidden /> Tentar de novo
        </Button>
      </Alert>
      </div>
    );
  }

  return (
    <motion.div
      className="space-y-3"
      variants={staggerContainer}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-40px" }}
    >
      {rows.map((row, i) => (
        <motion.div
          key={i}
          variants={fadeUp}
          whileHover={{ y: -4 }}
          whileTap={{ scale: 0.995 }}
          transition={{ type: "spring", stiffness: 350, damping: 26 }}
        >
        <Card className={cn("gap-0 p-4 transition-shadow duration-300 hover:shadow-xl sm:p-5", i === 0 && "border-primary ring-1 ring-primary/40")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex -space-x-2">
                {[row.a, row.b].map((t, j) => (
                  <motion.span
                    key={j}
                    className="inline-flex rounded-full"
                    whileHover={{ scale: 1.15, rotate: j === 0 ? -8 : 8, zIndex: 1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 18 }}
                  >
                    <TokenIcon token={t} size={36} />
                  </motion.span>
                ))}
              </span>
              <div className="min-w-0">
                <h2 className="flex flex-wrap items-center gap-2 font-extrabold">
                  {row.a.symbol} / {row.b.symbol}
                  {i === 0 && <Badge><Sun aria-hidden /> POOL DA CASA</Badge>}
                </h2>
                <p className="text-xs text-muted-foreground">Taxa 0,25% · V2</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Liquidez (TVL)</p>
              {pairsLoading || (row.exists && !("tvl" in row)) ? (
                <Skeleton className="ml-auto h-7 w-24" />
              ) : (
                <p className="text-lg font-extrabold">
                  {row.exists && "tvl" in row ? (
                    <AnimatedNumber value={row.tvl ?? null} format={fmtUsd} />
                  ) : "—"}
                </p>
              )}
            </div>
          </div>
          {row.readFailed ? (
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground" role="alert">
              <AlertTriangle size={16} aria-hidden className="text-red-700 dark:text-red-400" />
              Não deu pra ler esta pool agora.
              <Button size="sm" variant="outline" onClick={() => refetchPairs()}>
                <RefreshCw aria-hidden /> Tentar de novo
              </Button>
            </p>
          ) : pairsLoading ? (
            <div className="mt-3 space-y-2" role="status" aria-label={`Carregando pool ${row.a.symbol}/${row.b.symbol}`}>
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-5 w-1/2" />
            </div>
          ) : row.exists && "reserveA" in row && row.reserveA != null ? (
            <>
              <p className="mt-3 text-sm break-words text-muted-foreground">
                Reservas: <strong className="text-foreground"><AnimatedNumber value={row.reserveA} format={fmtAmount} /> {row.a.symbol}</strong>
                {row.reserveAUsd != null ? <> (≈ <AnimatedNumber value={row.reserveAUsd} format={fmtUsd} />)</> : null} +{" "}
                <strong className="text-foreground"><AnimatedNumber value={row.reserveB ?? 0} format={fmtAmount} /> {row.b.symbol}</strong>
                {row.reserveBUsd != null ? <> (≈ <AnimatedNumber value={row.reserveBUsd} format={fmtUsd} />)</> : null}
              </p>
              {(row.priceA != null || row.priceB != null) && (
                <p className="mt-1 text-sm break-words text-muted-foreground">
                  {row.priceA != null ? <>1 {row.a.symbol} ≈ <AnimatedNumber value={row.priceA} format={fmtUsd} /></> : null}
                  {row.priceA != null && row.priceB != null ? " · " : null}
                  {row.priceB != null ? <>1 {row.b.symbol} ≈ <AnimatedNumber value={row.priceB} format={fmtUsd} /></> : null}
                </p>
              )}
            </>
          ) : row.exists ? (
            <div className="mt-3 space-y-2" role="status" aria-label="Lendo reservas on-chain">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-5 w-1/2" />
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Pool ainda não criada — quem adicionar liquidez primeiro cria o par e define o preço inicial.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild className="min-w-44 flex-1 sm:flex-none">
              <Link href={`/liquidity/?a=${row.a.symbol}&b=${row.b.symbol}`}><Plus aria-hidden /> Adicionar liquidez</Link>
            </Button>
            {row.exists && row.pair && (
              <Button asChild variant="outline" className="min-w-44 flex-1 font-semibold sm:flex-none">
                <a href={`https://bscscan.com/address/${row.pair}`} target="_blank" rel="noreferrer">
                  Contrato da pool <ExternalLink aria-hidden />
                </a>
              </Button>
            )}
          </div>
        </Card>
        </motion.div>
      ))}
      <motion.p
        variants={fadeUp}
        className="pt-2 text-center text-xs text-muted-foreground"
      >
        TVL lido das reservas on-chain + preço USD público. APR depende do volume de trocas e não é exibido pra não inventar número.
      </motion.p>
    </motion.div>
  );
}
