"use client";

import { useEffect, useRef, useState } from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AnimatedCheck, CtaLabel } from "./motion";

/**
 * Compartilha A PÁGINA VISITADA: título e URL são lidos no clique
 * (document.title + window.location.href), então Swap, Pools e
 * Liquidez compartilham cada uma a sua própria página — nunca a home.
 *
 * Web Share API quando o aparelho/navegador oferece (celular);
 * sem ela (ou se ela falhar), copia o link e confirma no toast.
 * Cancelar a folha de compartilhamento não copia nada nem avisa erro.
 */
export function ShareButton({ className }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    []
  );

  async function copyLink(url: string) {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      // Navegador interno de app / contexto sem Clipboard API.
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      textarea.remove();
    }
    if (ok) {
      setCopied(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2500);
      toast.success("Link desta página copiado.");
    } else {
      toast.error(
        "Não deu pra copiar o link. Copie o endereço na barra do navegador."
      );
    }
  }

  async function handleShare() {
    if (busy) return;
    const url = window.location.href;
    const title = document.title;
    const text =
      document
        .querySelector<HTMLMetaElement>('meta[name="description"]')
        ?.content.trim() || title;
    const data: ShareData = { title, text, url };

    if (
      typeof navigator.share === "function" &&
      (typeof navigator.canShare !== "function" || navigator.canShare(data))
    ) {
      setBusy(true);
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        // Usuário fechou a folha de compartilhamento: nada a fazer.
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        // Qualquer outra falha cai pra copiar o link.
      } finally {
        setBusy(false);
      }
    }
    await copyLink(url);
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleShare}
      disabled={busy}
      aria-live="polite"
      className={cn("min-h-11", className)}
    >
      <CtaLabel stateKey={copied ? "copied" : "share"}>
        {copied ? (
          <>
            <AnimatedCheck size={18} className="text-green-700 dark:text-green-400" />
            Link copiado
          </>
        ) : (
          <>
            <Share2 aria-hidden /> Compartilhar
          </>
        )}
      </CtaLabel>
    </Button>
  );
}
