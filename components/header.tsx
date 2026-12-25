"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sun, Moon } from "lucide-react";
import { useEffect, useState } from "react";
import { ConnectButton } from "./connect-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Swap" },
  { href: "/pools/", label: "Pools" },
  { href: "/liquidity/", label: "Liquidez" },
];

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
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:gap-3">
        <Link
          href="/"
          aria-label="LightDex — página inicial (Swap)"
          className="flex min-h-11 shrink-0 items-center gap-2 rounded-full pr-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-light.png" alt="" className="h-9 w-9 rounded-full shadow" />
          <span className="text-lg font-extrabold tracking-tight">
            Light<span className="text-primary">Dex</span>
          </span>
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-1 sm:flex">
          {NAV.map((item) => (
            <Button
              key={item.href}
              asChild
              variant={pathname === item.href ? "secondary" : "ghost"}
              className="font-semibold"
            >
              <Link
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
              >
                {item.label}
              </Link>
            </Button>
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
            {dark ? <Sun /> : <Moon />}
          </Button>
          <ConnectButton />
        </div>
      </div>
      <nav
        aria-label="Principal"
        className="flex items-center justify-center gap-1 px-4 pb-2 sm:hidden"
      >
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={pathname === item.href ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 flex-1 items-center justify-center rounded-full px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              pathname === item.href
                ? "bg-secondary text-secondary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
