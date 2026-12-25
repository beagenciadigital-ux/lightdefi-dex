"use client";
/**
 * Transição de tela: o template remonta a cada navegação (Swap ↔
 * Pools ↔ Liquidez), então o conteúdo entra deslizando/subindo
 * enquanto header e rodapé ficam parados.
 */
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { EASE_OUT } from "@/components/motion";

export default function Template({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}
