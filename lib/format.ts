export function fmtAmount(value: number, maxDecimals = 6): string {
  if (!isFinite(value) || value === 0) return "0";
  if (value < 0.000001) return value.toExponential(2);
  return value.toLocaleString("pt-BR", { maximumFractionDigits: maxDecimals });
}
export function fmtUsd(value: number | null | undefined): string {
  if (value == null || !isFinite(value)) return "—";
  if (value > 0 && value < 0.01) return "$" + value.toPrecision(2);
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
}
export function shortAddress(addr: string): string {
  return addr.slice(0, 6) + "…" + addr.slice(-4);
}
