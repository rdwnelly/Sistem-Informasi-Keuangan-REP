"use client";
import { Download, Share, PlusSquare, MoreVertical, Zap, Maximize2, BellRing, X } from "lucide-react";

/** Kunci sessionStorage: diset saat login berhasil agar notifikasi tampil sekali setelah login */
export const KUNCI_TAWARAN_PASANG = "sikrep_tawarkan_pasang";

/** Apakah aplikasi sedang dibuka sebagai aplikasi terpasang (dari ikon layar utama) */
export const sudahTerpasang = () => {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
};

export const deteksiPerangkat = () => {
  if (typeof window === "undefined") return { hp: false, ios: false };
  const ua = window.navigator.userAgent || "";
  // iPadOS modern melapor sebagai Mac; kenali dari layar sentuh
  const ios = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && window.navigator.maxTouchPoints > 1);
  const hp = ios || /android|mobile/i.test(ua) || window.matchMedia?.("(max-width: 767px)").matches;
  return { hp, ios };
};

const MANFAAT = [
  { icon: Zap, teks: "Buka lebih cepat langsung dari layar utama" },
  { icon: Maximize2, teks: "Tampil layar penuh tanpa bilah browser" },
  { icon: BellRing, teks: "Akses jurnal, laporan & slip gaji dalam 1 ketukan" },
];

/**
 * Lembar notifikasi "Pasang Aplikasi" untuk HP.
 * - Android/Chrome: tombol memanggil dialog instal bawaan (beforeinstallprompt)
 * - iPhone/iPad   : panduan Bagikan → Tambah ke Layar Utama
 * - Browser lain  : panduan lewat menu browser
 */
export default function InstallPrompt({ open, onClose, deferredPrompt, onInstall, ios }) {
  if (!open) return null;

  const langkah = ios
    ? [
        { icon: Share, teks: <>Ketuk ikon <b>Bagikan</b> di bilah bawah Safari</> },
        { icon: PlusSquare, teks: <>Pilih <b>Tambah ke Layar Utama</b></> },
        { icon: Download, teks: <>Ketuk <b>Tambah</b> di pojok kanan atas</> },
      ]
    : [
        { icon: MoreVertical, teks: <>Ketuk menu <b>⋮</b> di pojok kanan atas browser</> },
        { icon: Download, teks: <>Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b></> },
        { icon: PlusSquare, teks: <>Konfirmasi dengan <b>Instal</b></> },
      ];

  return (
    <div className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center print:hidden" role="dialog" aria-modal="true" aria-labelledby="judul-pasang">
      <div className="absolute inset-0 bg-papua-primary-dark/60 backdrop-blur-sm animate-[fade_.3s_ease-out_.5s_both]" onClick={onClose} />
      <div className="relative w-full sm:max-w-sm bg-papua-bg rounded-t-[2rem] sm:rounded-3xl shadow-2xl overflow-hidden animate-[sheet_.35s_ease-out_.5s_both] pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:pb-4">
        {/* Kepala bergaya bento */}
        <div className="relative bg-papua-primary text-white px-6 pt-6 pb-5">
          <div className="absolute inset-0 bg-papua-pattern text-white pointer-events-none" aria-hidden="true" />
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 grid place-items-center w-9 h-9 rounded-full bg-white/10 text-white/80"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="relative flex items-center gap-4">
            <img src="/icons/icon-192x192.png" alt="" className="w-16 h-16 rounded-2xl bg-white shadow-lg" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-papua-accent">Aplikasi HP</p>
              <h2 id="judul-pasang" className="text-xl font-bold leading-tight">Pasang SIK-REP</h2>
              <p className="text-xs text-white/70">Gratis · tanpa Play Store / App Store</p>
            </div>
          </div>
        </div>

        <div className="px-5 pt-4 space-y-4">
          <ul className="grid grid-cols-3 gap-2">
            {MANFAAT.map((m) => (
              <li key={m.teks} className="rounded-2xl bg-white border border-papua-primary/10 p-2.5 text-center">
                <m.icon className="w-5 h-5 mx-auto text-papua-accent-dark" />
                <p className="text-[10.5px] leading-tight font-semibold text-papua-primary/80 mt-1.5">{m.teks}</p>
              </li>
            ))}
          </ul>

          {deferredPrompt && !ios ? (
            <button
              type="button"
              onClick={onInstall}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-papua-accent hover:bg-papua-accent-dark hover:text-white text-papua-primary-dark py-3.5 text-base font-bold shadow-sm"
            >
              <Download className="w-5 h-5" /> Pasang Sekarang
            </button>
          ) : (
            <div className="rounded-2xl bg-white border border-papua-primary/10 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-papua-primary/60 mb-3">
                Cara memasang di {ios ? "iPhone / iPad" : "HP Anda"}
              </p>
              <ol className="space-y-2.5">
                {langkah.map((l, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm text-papua-primary/85">
                    <span className="grid place-items-center w-8 h-8 rounded-xl bg-papua-accent/20 text-papua-primary shrink-0">
                      <l.icon className="w-4 h-4" />
                    </span>
                    <span>
                      <b className="text-papua-primary">{i + 1}.</b> {l.teks}
                    </span>
                  </li>
                ))}
              </ol>
              {ios && <p className="text-[11px] text-papua-primary/50 mt-3">Gunakan browser Safari agar menu Tambah ke Layar Utama tersedia.</p>}
            </div>
          )}

          <button type="button" onClick={onClose} className="w-full py-2.5 text-sm font-semibold text-papua-primary/60">
            Nanti saja
          </button>
        </div>
      </div>
    </div>
  );
}
