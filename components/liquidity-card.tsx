"use client";
import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Loader2, Plus } from "lucide-react";
import { formatUnits, parseUnits, zeroAddress, type Address } from "viem";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { TOKENS, ROUTER_V2, FACTORY_V2, tokenAddress, type Token } from "@/lib/tokens";
import { routerAbi, erc20Abi, factoryAbi, pairAbi } from "@/lib/abis";
import { fmtAmount } from "@/lib/format";
import { TokenSelect } from "./token-select";
import { ConnectButton } from "./connect-button";

const bySymbol = (s: string | null, fallback: string) =>
  TOKENS.find((t) => t.symbol === s) ?? TOKENS.find((t) => t.symbol === fallback)!;

export function LiquidityCard() {
  const { address, isConnected } = useAccount();
  const [tokenA, setTokenA] = useState<Token>(() => bySymbol(null, "LIGHT"));
  const [tokenB, setTokenB] = useState<Token>(() => bySymbol(null, "BNB"));
  const [amountA, setAmountA] = useState("");
  const [amountB, setAmountB] = useState("");
  const [removePct, setRemovePct] = useState(100);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setTokenA(bySymbol(params.get("a"), "LIGHT"));
    setTokenB(bySymbol(params.get("b"), "BNB"));
  }, []);

  const { data: pair } = useReadContract({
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
  const ratio = useMemo(() => {
    if (!reserves || !token0) return null;
    const aIs0 = (token0 as Address).toLowerCase() === tokenAddress(tokenA).toLowerCase();
    const rA = Number(formatUnits(aIs0 ? reserves[0] : reserves[1], tokenA.decimals));
    const rB = Number(formatUnits(aIs0 ? reserves[1] : reserves[0], tokenB.decimals));
    return rA > 0 ? rB / rA : null;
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

  const rawA = useMemo(() => { try { return amountA && Number(amountA) > 0 ? parseUnits(amountA, tokenA.decimals) : 0n; } catch { return 0n; } }, [amountA, tokenA]);
  const rawB = useMemo(() => { try { return amountB && Number(amountB) > 0 ? parseUnits(amountB, tokenB.decimals) : 0n; } catch { return 0n; } }, [amountB, tokenB]);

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
    if (confirmed) { setStatus("Transação confirmada na BNB Chain."); refetchLp();
      allowanceA.refetch(); allowanceB.refetch(); lpAllowance.refetch(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed]);
  const busy = writing || confirming;
  const deadline = () => BigInt(Math.floor(Date.now() / 1000) + 20 * 60);
  const min95 = (v: bigint) => (v * 95n) / 100n;

  async function run(fn: () => Promise<`0x${string}`>, label: string) {
    setStatus(null);
    try { const hash = await fn(); setTxHash(hash); setStatus(label + " enviada, aguardando confirmação…"); }
    catch (e) { setStatus(e instanceof Error ? e.message.split("\n")[0] : label + " recusada."); }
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
        args: [tokenAddress(token), rawToken, min95(rawToken), min95(rawEth), address, deadline()], value: rawEth }), "Liquidez");
    } else {
      await run(() => writeContractAsync({ address: ROUTER_V2, abi: routerAbi, functionName: "addLiquidity",
        args: [tokenAddress(tokenA), tokenAddress(tokenB), rawA, rawB, min95(rawA), min95(rawB), address, deadline()] }), "Liquidez");
    }
  }

  const lpToRemove = lpBalance ? ((lpBalance as bigint) * BigInt(removePct)) / 100n : 0n;
  const needApproveLp = lpToRemove > 0n && (lpAllowance.data == null || (lpAllowance.data as bigint) < lpToRemove);
  async function handleRemove() {
    if (!address || lpToRemove === 0n) return;
    if (tokenA.address === "native" || tokenB.address === "native") {
      const token = tokenA.address === "native" ? tokenB : tokenA;
      await run(() => writeContractAsync({ address: ROUTER_V2, abi: routerAbi, functionName: "removeLiquidityETH",
        args: [tokenAddress(token), lpToRemove, 0n, 0n, address, deadline()] }), "Remoção");
    } else {
      await run(() => writeContractAsync({ address: ROUTER_V2, abi: routerAbi, functionName: "removeLiquidity",
        args: [tokenAddress(tokenA), tokenAddress(tokenB), lpToRemove, 0n, 0n, address, deadline()] }), "Remoção");
    }
  }

  const inputRow = (label: string, value: string, setValue: (v: string) => void,
    token: Token, setToken: (t: Token) => void, exclude: Token, onType?: (v: string) => void) => (
    <div className="rounded-2xl bg-muted p-4">
      <p className="mb-1 text-sm text-muted-foreground">{label}</p>
      <div className="flex items-center gap-3">
        <input type="number" inputMode="decimal" min="0" placeholder="0,0" value={value}
          onChange={(e) => { setValue(e.target.value); onType?.(e.target.value); }}
          className="w-full min-w-0 bg-transparent text-2xl font-extrabold outline-none placeholder:text-muted-foreground/50" />
        <TokenSelect value={token} exclude={exclude} onChange={setToken} />
      </div>
    </div>
  );

  return (
    <section className="w-full max-w-md rounded-3xl border border-border bg-card p-4 shadow-xl sm:p-5">
      <h2 className="mb-1 text-xl font-extrabold">Liquidez</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        {pairAddress
          ? <>Pool {tokenA.symbol}/{tokenB.symbol} ativa{ratio ? <> · 1 {tokenA.symbol} ≈ {fmtAmount(ratio)} {tokenB.symbol}</> : null}. Você recebe tokens LP e ganha parte da taxa de 0,25% das trocas.</>
          : <>Pool {tokenA.symbol}/{tokenB.symbol} ainda não existe — adicionar liquidez cria o par e define o preço inicial.</>}
      </p>
      <div className="space-y-2">
        {inputRow("Token A", amountA, setAmountA, tokenA, setTokenA, tokenB,
          (v) => { if (ratio && Number(v) > 0) setAmountB(String(Number(v) * ratio)); })}
        <div className="flex justify-center text-primary"><Plus size={20} strokeWidth={2.5} /></div>
        {inputRow("Token B", amountB, setAmountB, tokenB, setTokenB, tokenA,
          (v) => { if (ratio && Number(v) > 0) setAmountA(String(Number(v) / ratio)); })}
      </div>

      <div className="mt-4 space-y-2">
        {!isConnected ? (
          <div className="flex justify-center"><ConnectButton /></div>
        ) : needApproveA ? (
          <button disabled={busy} onClick={() => tokenA.address !== "native" && run(() =>
            writeContractAsync({ address: tokenA.address as Address, abi: erc20Abi, functionName: "approve", args: [ROUTER_V2, rawA] }), "Aprovação")}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 font-extrabold text-primary-foreground disabled:opacity-60">
            {busy && <Loader2 size={18} className="animate-spin" />} Aprovar {tokenA.symbol}</button>
        ) : needApproveB ? (
          <button disabled={busy} onClick={() => tokenB.address !== "native" && run(() =>
            writeContractAsync({ address: tokenB.address as Address, abi: erc20Abi, functionName: "approve", args: [ROUTER_V2, rawB] }), "Aprovação")}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 font-extrabold text-primary-foreground disabled:opacity-60">
            {busy && <Loader2 size={18} className="animate-spin" />} Aprovar {tokenB.symbol}</button>
        ) : (
          <button disabled={busy || rawA === 0n || rawB === 0n} onClick={handleAdd}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 font-extrabold text-primary-foreground disabled:opacity-60">
            {busy && <Loader2 size={18} className="animate-spin" />} Adicionar liquidez</button>
        )}
      </div>

      {isConnected && lpBalance != null && (lpBalance as bigint) > 0n && (
        <div className="mt-5 rounded-2xl border border-border p-4">
          <p className="font-bold">Sua posição</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {fmtAmount(Number(formatUnits(lpBalance as bigint, 18)))} LP
            {sharePct != null ? <> · {sharePct.toFixed(4)}% da pool</> : null}
          </p>
          <div className="mt-3 flex items-center gap-2">
            {[25, 50, 75, 100].map((v) => (
              <button key={v} onClick={() => setRemovePct(v)}
                className={`rounded-full px-3 py-1.5 text-sm font-bold ${removePct === v ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{v}%</button>
            ))}
          </div>
          {needApproveLp ? (
            <button disabled={busy} onClick={() => pairAddress && run(() =>
              writeContractAsync({ address: pairAddress, abi: pairAbi, functionName: "approve", args: [ROUTER_V2, lpToRemove] }), "Aprovação LP")}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-primary py-3 font-extrabold text-primary disabled:opacity-60">
              {busy && <Loader2 size={18} className="animate-spin" />} Aprovar LP</button>
          ) : (
            <button disabled={busy || lpToRemove === 0n} onClick={handleRemove}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-primary py-3 font-extrabold text-primary disabled:opacity-60">
              {busy && <Loader2 size={18} className="animate-spin" />} Remover {removePct}% da liquidez</button>
          )}
        </div>
      )}

      {status && <p className="mt-3 text-sm text-muted-foreground">{status}</p>}
      {txHash && (
        <a href={`https://bscscan.com/tx/${txHash}`} target="_blank" rel="noreferrer"
          className="mt-2 flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          Ver transação no BscScan <ExternalLink size={14} /></a>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Liquidez pode sofrer perda impermanente se os preços se moverem. Nada aqui é promessa de retorno.
      </p>
    </section>
  );
}
