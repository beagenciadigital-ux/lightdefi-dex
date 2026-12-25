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
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains("dark")); }, []);
  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("lightdefi-theme", next ? "dark" : "light");
  }
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-light.png" alt="LightDex" className="h-9 w-9 rounded-full shadow" />
          <span className="text-lg font-extrabold tracking-tight">Light<span className="text-primary">Dex</span></span>
        </Link>
        <nav className="hidden items-center gap-1 sm:flex">
          {NAV.map((item) => (
            <Button key={item.href} asChild variant={pathname === item.href ? "secondary" : "ghost"} className="font-semibold">
              <Link href={item.href} aria-current={pathname === item.href ? "page" : undefined}>{item.label}</Link>
            </Button>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Alternar tema claro/escuro" onClick={toggleTheme}>
            {dark ? <Sun /> : <Moon />}
          </Button>
          <ConnectButton />
        </div>
      </div>
      <nav className="flex items-center justify-center gap-1 pb-2 sm:hidden">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${pathname === item.href ? "bg-muted text-foreground" : "text-muted-foreground"}`}>
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
