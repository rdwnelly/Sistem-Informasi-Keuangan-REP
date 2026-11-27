"use client";
import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import BottomNav from "@/components/BottomNav";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { usePathname } from "next/navigation";
import { Download } from "lucide-react";
import { cariJudulHalaman } from "@/components/navigation";
import InstallPrompt, { KUNCI_TAWARAN_PASANG, sudahTerpasang, deteksiPerangkat } from "@/components/InstallPrompt";

function LayoutWrapper({ children }) {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallSuccess, setShowInstallSuccess] = useState(false);
  const [tampilPasang, setTampilPasang] = useState(false);
  const [perangkat, setPerangkat] = useState({ hp: false, ios: false, terpasang: true });

  useEffect(() => {
    setPerangkat({ ...deteksiPerangkat(), terpasang: sudahTerpasang() });
  }, []);

  // Notifikasi pasang aplikasi: tampil sekali tepat setelah login berhasil (khusus HP, bila belum terpasang)
  useEffect(() => {
    if (!user || pathname === "/login") return;
    let ditawarkan = false;
    try {
      ditawarkan = sessionStorage.getItem(KUNCI_TAWARAN_PASANG) === "1";
      if (ditawarkan) sessionStorage.removeItem(KUNCI_TAWARAN_PASANG);
    } catch {}
    const { hp } = deteksiPerangkat();
    // Langsung set state (tanpa timer) agar tidak batal oleh cleanup effect; jeda tampil diatur animasi CSS
    if (ditawarkan && hp && !sudahTerpasang()) setTampilPasang(true);
  }, [user, pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setTampilPasang(false);
      setPerangkat((p) => ({ ...p, terpasang: true }));
      setShowInstallSuccess(true);
      setTimeout(() => setShowInstallSuccess(false), 3000);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // Jangan tampilkan navigasi di halaman login
  if (pathname === "/login") {
    return <main className="min-h-screen bg-papua-bg">{children}</main>;
  }

  // Tampilkan loading state saat mengecek auth
  if (loading) {
    return (
      <main className="min-h-screen bg-papua-bg flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-papua-accent/20 border-t-papua-accent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-papua-primary font-medium">Memuat...</p>
        </div>
      </main>
    );
  }

  // Jika belum login, jangan render antarmuka utama (akan di-redirect oleh AuthContext)
  if (!user) return null;

  const installApp = async () => {
    try {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice && choice.outcome === "accepted") {
        setTampilPasang(false);
        setShowInstallSuccess(true);
        setTimeout(() => setShowInstallSuccess(false), 3000);
      }
      setDeferredPrompt(null);
    } catch (err) {
      console.warn("PWA install prompt error:", err);
    }
  };

  return (
    <div className="min-h-screen bg-papua-bg">
      <Sidebar />

      <div className="flex flex-col md:ml-64 min-h-screen relative">
        {/* Header ringkas khusus HP */}
        <header className="md:hidden sticky top-0 z-30 bg-papua-bg/90 backdrop-blur-md border-b border-papua-primary/10 pt-[env(safe-area-inset-top)] print:hidden">
          <div className="flex items-center justify-between gap-3 px-4 h-14">
            <div className="flex items-center gap-2.5 min-w-0">
              <img src="/logo.jpg" alt="REP" className="w-8 h-8 rounded-xl object-contain bg-white border border-papua-primary/15" />
              <div className="min-w-0 leading-tight">
                <p className="text-[10px] font-bold uppercase tracking-wider text-papua-primary/50">SIK-REP</p>
                <p className="font-serif font-bold text-papua-primary text-[15px] truncate">{cariJudulHalaman(pathname)}</p>
              </div>
            </div>
            {(deferredPrompt || (perangkat.hp && !perangkat.terpasang)) && (
              <button
                onClick={() => setTampilPasang(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-papua-accent text-papua-primary-dark rounded-full text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" /> Pasang
              </button>
            )}
          </div>
        </header>

        {showInstallSuccess && (
          <div className="fixed right-4 top-16 z-50 bg-papua-green text-white px-4 py-2 rounded-2xl shadow-md">
            Aplikasi berhasil dipasang
          </div>
        )}

        {/* Area halaman: ruang bawah untuk bilah navigasi HP */}
        <main className="flex-1 w-full max-w-full overflow-x-hidden px-4 sm:px-6 md:px-8 pt-4 md:pt-8 pb-[calc(env(safe-area-inset-bottom)+6rem)] md:pb-10 print:p-0">
          {children}
        </main>
      </div>

      <BottomNav onPasang={!perangkat.terpasang ? () => setTampilPasang(true) : undefined} />

      <InstallPrompt
        open={tampilPasang}
        onClose={() => setTampilPasang(false)}
        deferredPrompt={deferredPrompt}
        onInstall={installApp}
        ios={perangkat.ios}
      />
    </div>
  );
}

export default function ClientLayout({ children }) {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    )
      return;

    // Register service worker only in production environment.
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        reg.update();
      })
      .catch((err) => {
        console.warn("Service worker registration failed:", err);
      });
  }, []);

  return (
    <AuthProvider>
      <LayoutWrapper>{children}</LayoutWrapper>
    </AuthProvider>
  );
}
