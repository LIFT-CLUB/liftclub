"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function PwaInstall() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("[pwa] Service worker registration failed.", error);
    });

    const handler = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    if (ios && !standalone) window.queueMicrotask(() => setVisible(true));
  }, []);

  async function install() {
    if (!prompt) {
      setMessage("On iPhone: tap Share, then Add to Home Screen. On Android: open the browser menu and choose Install app.");
      return;
    }
    await prompt.prompt();
    const choice = await prompt.userChoice;
    setVisible(false);
    setPrompt(null);
    if (choice.outcome === "accepted") setMessage("LiftClub was added to your home screen.");
  }

  if (!visible && !message) return null;

  return (
    <aside
      aria-live="polite"
      className="fixed bottom-3 left-3 right-3 z-[70] mx-auto max-w-md rounded-2xl border border-white/90 bg-slate-950/95 p-3 text-white shadow-2xl shadow-slate-950/25 backdrop-blur-xl sm:left-auto sm:right-5 sm:w-[360px]"
    >
      {visible ? (
        <div className="flex items-center gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-white">
            <Image src="/liftclub-mark.png" alt="" width={36} height={36} className="size-9 rounded-lg object-contain" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Install LiftClub</p>
            <p className="mt-0.5 text-xs text-slate-300">Add the app to your phone for quick access.</p>
          </div>
          <button
            type="button"
            onClick={() => void install()}
            className="shrink-0 rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-950"
          >
            Install
          </button>
          <button
            type="button"
            onClick={() => setVisible(false)}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-300 hover:bg-white/10"
            aria-label="Dismiss install prompt"
          >
            ×
          </button>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs leading-relaxed">{message}</p>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="grid size-7 shrink-0 place-items-center rounded-lg text-slate-300 hover:bg-white/10"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}
    </aside>
  );
}
