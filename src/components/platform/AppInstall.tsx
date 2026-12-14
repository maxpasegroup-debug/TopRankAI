"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
const InstallContext = createContext<{ install: (() => Promise<void>) | null; ios: boolean }>({ install: null, ios: false });

export function AppInstallProvider({ children }: { children: ReactNode }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone;
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/notifications-sw.js").catch(() => {
        // Browsing also works when the device disallows service workers.
      });
    }
    if (standalone) return;
    setIos(/iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    const capture = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const installed = () => { setPrompt(null); setIos(false); };
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  async function install() {
    if (!prompt) return;
    setPrompt(null);
    await prompt.prompt();
    await prompt.userChoice;
  }
  return <InstallContext.Provider value={{ install: prompt ? install : null, ios }}>{children}</InstallContext.Provider>;
}

export function InstallButton() {
  const { install, ios } = useContext(InstallContext);
  const [help, setHelp] = useState(false);
  if (install) return <button className="tp-btn tp-btn-soft install-button" type="button" onClick={() => void install().catch(() => setHelp(true))}>Install TopRank AI</button>;
  if (!ios && !help) return null;
  return <div className="install-help">
    <button className="tp-btn tp-btn-soft" type="button" aria-expanded={help} onClick={() => setHelp(!help)}>Install TopRank AI</button>
    {help && <p>{ios ? "In Safari, tap Share, then Add to Home Screen and Add." : "Open your browser menu and choose Install app or Add to Home screen."}</p>}
  </div>;
}
