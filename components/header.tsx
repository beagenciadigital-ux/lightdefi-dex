"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sun, Moon } from "lucide-react";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ConnectButton } from "./connect-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Swap" },
  { href: "/pools/", label: "Pools" },
  { href: "/liquidity/", label: "Liquidez" },
];

/**
 * Item de navegação com pílula animada: o fundo da aba ativa desliza
 * (layoutId) de um item pro outro em vez de piscar. Desktop e celular
 * têm layoutIds separados porque os dois navs existem no DOM.
 */
function NavItem({
  href,
  label,
  active,
  pillId,
  className,
}: {
  href: string;
  label: string;
  active: boolean;
  pillId: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        active
          ? "text-secondary-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        className
      )}
    >
      {active && (
        <motion.span
          layoutId={pillId}
          aria-hidden
          className="absolute inset-0 rounded-full bg-secondary shadow-sm"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      )}
      <span className="relative z-10">{label}</span>
    </Link>
  );
}

export function Header() {
  const pathname = usePathname();
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setDark(root.classList.contains("dark"));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  function toggleTheme() {
    const next = !(dark ?? document.documentElement.classList.contains("dark"));
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("lightdefi-theme", next ? "dark" : "light");
    } catch {
      // Navegador interno de app pode bloquear localStorage; tema vale na sessão.
    }
  }

  return (
    <motion.header
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="sticky top-0 z-40 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur"
    >
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:gap-3">
        <Link
          href="/"
          aria-label="LightDex — página inicial (Swap)"
          className="group flex min-h-11 shrink-0 items-center gap-2 rounded-full pr-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <motion.span
            className="inline-flex"
            whileHover={{ rotate: 18, scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: "spring", stiffness: 350, damping: 18 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-light.png" alt="" className="h-9 w-9 rounded-full shadow" />
          </motion.span>
          <span className="text-lg font-extrabold tracking-tight">
            Light<span className="text-primary">Dex</span>
          </span>
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-1 sm:flex">
          {NAV.map((item) => (
            <NavItem
              key={item.href}
              {...item}
              active={pathname === item.href}
              pillId="nav-pill-desktop"
            />
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label={
              dark ? "Mudar para tema claro" : "Mudar para tema escuro"
            }
            aria-pressed={dark ?? undefined}
            onClick={toggleTheme}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={dark ? "sun" : "moon"}
                className="inline-flex"
                initial={{ opacity: 0, rotate: -70, scale: 0.6 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 70, scale: 0.6 }}
                transition={{ duration: 0.22 }}
              >
                {dark ? <Sun /> : <Moon />}
              </motion.span>
            </AnimatePresence>
          </Button>
          <ConnectButton />
        </div>
      </div>
      <nav
        aria-label="Principal"
        className="flex items-center justify-center gap-1 px-4 pb-2 sm:hidden"
      >
        {NAV.map((item) => (
          <NavItem
            key={item.href}
            {...item}
            active={pathname === item.href}
            pillId="nav-pill-mobile"
            className="flex-1"
          />
        ))}
      </nav>
    </motion.header>
  );
}
