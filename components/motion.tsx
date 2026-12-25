"use client";
/**
 * Primitivos de animação da LightDex (framer-motion).
 *
 * Regras:
 * - `MotionConfig reducedMotion="user"` (em providers.tsx) desliga
 *   transform/layout pra quem pediu menos movimento no sistema;
 *   aqui, o que não é transform (número contando, check desenhando,
 *   pontinhos) confere `useReducedMotion` e vira estático.
 * - Só transform/opacity (compositor) — fluido no celular, sem
 *   animar layout fora das expansões de painel (height, curtas).
 */
import { useEffect, useRef, type ReactNode } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type Variants,
} from "framer-motion";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 300, damping: 28 },
  },
};

export const staggerContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

/** Entrada suave quando o bloco aparece na tela (uma vez só). */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 18,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.5, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

/** Container que faz os filhos (StaggerItem) entrarem em cascata. */
export function Stagger({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      variants={staggerContainer}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-40px" }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
  hover = false,
}: {
  children: ReactNode;
  className?: string;
  /** Levanta no hover e afunda no toque (cards). */
  hover?: boolean;
}) {
  return (
    <motion.div
      className={className}
      variants={fadeUp}
      whileHover={hover ? { y: -4 } : undefined}
      whileTap={hover ? { scale: 0.99 } : undefined}
      transition={{ type: "spring", stiffness: 350, damping: 26 }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Número contando até o valor (cotação, saldo, dólar, TVL…).
 * Conta a partir do valor anterior a cada atualização; na primeira
 * vez, a partir do zero. Leitor de tela ouve só o valor final.
 */
export function AnimatedNumber({
  value,
  format,
  className,
  placeholder = "—",
}: {
  value: number | null | undefined;
  format: (n: number) => string;
  className?: string;
  placeholder?: string;
}) {
  const reduce = useReducedMotion();
  const motionValue = useMotionValue(0);
  const formatRef = useRef(format);
  formatRef.current = format;
  const text = useTransform(motionValue, (v) => formatRef.current(v));
  const first = useRef(true);

  useEffect(() => {
    if (value == null || !isFinite(value)) return;
    if (reduce) {
      motionValue.set(value);
      first.current = false;
      return;
    }
    const controls = animate(motionValue, value, {
      duration: first.current ? 0.9 : 0.55,
      ease: EASE_OUT,
    });
    first.current = false;
    return () => controls.stop();
  }, [value, reduce, motionValue]);

  if (value == null || !isFinite(value)) {
    return <span className={cn("tabular-nums", className)}>{placeholder}</span>;
  }
  return (
    <span className={cn("tabular-nums", className)}>
      <motion.span aria-hidden>{text}</motion.span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}

/** Check de sucesso desenhando (círculo + tique), com pop de escala. */
export function AnimatedCheck({
  size = 20,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      aria-hidden
      className={cn("inline-flex shrink-0", className)}
      initial={reduce ? false : { scale: 0.5, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 400, damping: 20 }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <motion.circle
          cx="12"
          cy="12"
          r="10"
          initial={{ pathLength: reduce ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
        />
        <motion.path
          d="M8 12.5l2.6 2.6L16 9.4"
          initial={{ pathLength: reduce ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.3, delay: reduce ? 0 : 0.35, ease: EASE_OUT }}
        />
      </svg>
    </motion.span>
  );
}

/** Pontinhos animados de "cotando… / confirmando…". */
export function AnimatedDots() {
  const reduce = useReducedMotion();
  if (reduce) return <span aria-hidden>…</span>;
  return (
    <span aria-hidden className="inline-flex">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          animate={{ opacity: [0.2, 1, 0.2], y: [0, -2, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
        >
          .
        </motion.span>
      ))}
    </span>
  );
}

/**
 * Rótulo do botão principal trocando com deslize vertical a cada
 * estado (cotando → aprovar → aprovando → trocar → trocando → sucesso).
 */
export function CtaLabel({
  stateKey,
  children,
}: {
  stateKey: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={stateKey}
        className="inline-flex items-center justify-center gap-2"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.16, ease: EASE_OUT }}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  );
}

/** Painel que abre/fecha expandindo a altura (detalhes, posição, erro). */
export function AnimatedExpand({
  show,
  children,
}: {
  show: boolean;
  children: ReactNode;
}) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.32, ease: EASE_OUT }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export type TxStatusData = {
  kind: "success" | "error" | "info";
  message: string;
} | null;

/**
 * Feedback da transação: sucesso com check desenhando, erro com
 * tremida curta, andamento com spinner — entrando/saindo expandindo.
 */
export function TxStatus({ status }: { status: TxStatusData }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {status && (
        <motion.div
          key={status.kind + status.message}
          initial={{ opacity: 0, height: 0, y: -4 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: -4 }}
          transition={{ duration: 0.3, ease: EASE_OUT }}
          className="overflow-hidden"
        >
          <div className="pt-3">
            <Alert variant={status.kind === "error" ? "destructive" : "default"}>
              {status.kind === "success" && (
                <AnimatedCheck
                  size={18}
                  className="mt-0.5 text-green-700 dark:text-green-400"
                />
              )}
              {status.kind === "error" && (
                <span
                  aria-hidden
                  className="mt-0.5 inline-flex shrink-0 motion-safe:animate-[ld-shake_0.45s_ease-out_0.1s_both]"
                >
                  <AlertTriangle size={16} />
                </span>
              )}
              {status.kind === "info" && (
                <Loader2
                  aria-hidden
                  className="mt-0.5 animate-spin motion-reduce:animate-none"
                />
              )}
              <span>{status.message}</span>
            </Alert>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
