"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sun, Moon } from "lucide-react";
import { useEffect, useState } from "react";
import { ConnectButton } from "./connect-button";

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
          <img src="/logo-light.png" alt="Light DeFi" className="h-9 w-9 rounded-full shadow" />
          <span className="text-lg font-extrabold tracking-tight">Light<span className="text-primary">DeFi</span></span>
        </Link>
        <nav className="hidden items-center gap-1 sm:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${pathname === item.href ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <button aria-label="Alternar tema" onClick={toggleTheme}
            className="rounded-full border border-border bg-card p-2 text-muted-foreground hover:text-foreground">
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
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
