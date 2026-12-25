/**
 * Formatação pt-BR (vírgula decimal), NUNCA notação científica.
 * Valores minúsculos ganham casas decimais suficientes pra serem legíveis
 * (ex.: 1,54e-10 vira "0,000000000154"); abaixo de 1e-15 mostra "< 0,000000000000001".
 */
const MAX_DECIMALS = 15;

function decimalsForTiny(abs: number, significant = 3): number {
  // casas até o primeiro dígito significativo + (significant - 1) casas extras
  const firstSig = Math.ceil(-Math.log10(abs));
  return Math.min(MAX_DECIMALS, Math.max(0, firstSig + significant - 1));
}

export function fmtAmount(value: number, maxDecimals = 6): string {
  if (!isFinite(value) || value === 0) return "0";
  const abs = Math.abs(value);
  if (abs < 10 ** -MAX_DECIMALS) return value < 0 ? "> -0,000000000000001" : "< 0,000000000000001";
  const decimals = abs >= 10 ** -maxDecimals ? maxDecimals : decimalsForTiny(abs);
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

/** Valor em dólar pt-BR: "US$ 1.234,56"; pequeno ganha casas (ex.: "US$ 0,00000007"). */
export function fmtUsd(value: number | null | undefined): string {
  if (value == null || !isFinite(value)) return "—";
  if (value === 0) return "US$ 0,00";
  const abs = Math.abs(value);
  if (abs < 10 ** -MAX_DECIMALS) return value < 0 ? "> -US$ 0,000000000000001" : "< US$ 0,000000000000001";
  const decimals = abs >= 0.01 ? 2 : decimalsForTiny(abs, 2);
  const formatted = abs.toLocaleString("pt-BR", {
    minimumFractionDigits: abs >= 0.01 ? 2 : 0,
    maximumFractionDigits: decimals,
  });
  return `${value < 0 ? "-" : ""}US$ ${formatted}`;
}

/** Percentual pt-BR sem notação científica. */
export function fmtPct(value: number, decimals = 2): string {
  if (!isFinite(value)) return "—";
  return (
    value.toLocaleString("pt-BR", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }) + "%"
  );
}

/**
 * String decimal "crua" (ponto, sem notação científica) pra preencher input,
 * limitada às casas do token pra parseUnits não estourar.
 */
export function plainAmountString(value: number, maxDecimals = 18): string {
  if (!isFinite(value) || value <= 0) return "";
  const decimals = Math.min(maxDecimals, MAX_DECIMALS);
  return value
    .toFixed(decimals)
    .replace(/\.?0+$/, "");
}

export function shortAddress(addr: string): string {
  return addr.slice(0, 6) + "…" + addr.slice(-4);
}

/**
 * Entrada de valor pt-BR: o teclado decimal do celular manda vírgula.
 * Normaliza pra string com ponto (formato interno/parseUnits), aceitando
 * só dígitos e um separador. Retorna null se a digitação é inválida
 * (a tela simplesmente ignora a tecla).
 */
export function normalizeAmountInput(raw: string): string | null {
  const cleaned = raw.replace(/\s/g, "").replace(",", ".");
  if (cleaned === "") return "";
  if (!/^\d*\.?\d*$/.test(cleaned)) return null;
  return cleaned;
}

/** Exibição do valor digitado com vírgula decimal (pt-BR). */
export function displayAmountInput(normalized: string): string {
  return normalized.replace(".", ",");
}

/** Mensagem de erro de carteira/transação em pt-BR, com caminho de correção. */
export function friendlyTxError(error: unknown, action: string): string {
  const msg = error instanceof Error ? error.message : String(error ?? "");
  if (/user rejected|rejected the request|denied|cancel/i.test(msg)) {
    return `Você recusou ${action} na carteira. Nada foi enviado — toque de novo quando quiser.`;
  }
  if (/insufficient funds/i.test(msg)) {
    return "Saldo insuficiente pra pagar o valor + taxa de rede (BNB). Reduza o valor ou deposite BNB e tente de novo.";
  }
  if (/slippage|INSUFFICIENT_OUTPUT_AMOUNT|EXCESSIVE_INPUT_AMOUNT/i.test(msg)) {
    return "O preço moveu além do slippage tolerado e a troca reverteu (seus tokens não saíram). Tente de novo ou aumente o slippage no botão Slippage.";
  }
  if (/deadline|EXPIRED/i.test(msg)) {
    return "A cotação expirou antes da confirmação. Confira o valor e tente de novo.";
  }
  const firstLine = msg.split("\n").find((l) => l.trim())?.trim();
  return firstLine
    ? `Não deu pra concluir ${action}: ${firstLine}`
    : `Não deu pra concluir ${action}. Tente de novo.`;
}
