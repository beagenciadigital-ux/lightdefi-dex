// Prova read-only: cotação real no Router V2 da PancakeSwap via RPC público da BSC.
import { createPublicClient, http, formatUnits, parseUnits } from "viem";
import { bsc } from "viem/chains";

const ROUTER = "0x10ED43C718714eb63d5aA57B78B54704E256024E";
const WBNB = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c";
const USDT = "0x55d398326f99059fF775485246999027B3197955";
const LIGHT = "0x842668E2B9A73240aBF6532DEdC89c9c3e050C98";
const abi = [{ type: "function", name: "getAmountsOut", stateMutability: "view",
  inputs: [{ name: "amountIn", type: "uint256" }, { name: "path", type: "address[]" }],
  outputs: [{ name: "amounts", type: "uint256[]" }] }];

const client = createPublicClient({ chain: bsc, transport: http("https://bsc-dataseed.binance.org") });
for (const [label, path, outDecimals, outSymbol] of [
  ["1 BNB -> USDT", [WBNB, USDT], 18, "USDT"],
  ["0.1 BNB -> LIGHT", [WBNB, LIGHT], 9, "LIGHT"],
]) {
  const amountIn = parseUnits(label.startsWith("1 ") ? "1" : "0.1", 18);
  try {
    const amounts = await client.readContract({ address: ROUTER, abi, functionName: "getAmountsOut", args: [amountIn, path] });
    console.log(`${label}: ${formatUnits(amounts[amounts.length - 1], outDecimals)} ${outSymbol}`);
  } catch (e) {
    console.log(`${label}: sem cotação (${e.shortMessage || e.message})`);
  }
}
