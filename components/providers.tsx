"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { WagmiProvider } from "wagmi";
import { MotionConfig } from "framer-motion";
import { wagmiConfig } from "@/lib/wagmi";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  // Tema é aplicado antes da pintura pelo script no layout (sem flash).
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={200}>
          {/* reducedMotion="user": quem pediu menos movimento no
              sistema não recebe transform/layout, só fades curtos. */}
          <MotionConfig reducedMotion="user">
            {children}
            <Toaster />
          </MotionConfig>
        </TooltipProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
