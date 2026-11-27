"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut, X, Download } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { BOTTOM_NAV, MENU_GROUPS } from "@/components/navigation";

const WARNA_GRUP = [
  "bg-papua-primary text-white",
  "bg-papua-green text-white",
  "bg-papua-accent text-papua-primary-dark",
  "bg-[#F5EFE6] text-papua-primary",
];

/**
 * Bilah navigasi bawah khusus HP + lembar "Menu" berisi seluruh halaman
 * dalam tata letak bento.
 */
export default function BottomNav({ onPasang }) {
  const pathname = usePathname();
  const { logout, user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  // Tutup lembar menu saat berpindah halaman
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Kunci scroll saat lembar menu terbuka
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <>
      {/* LEMBAR MENU (bottom sheet) */}
      {menuOpen && (
        <div className="fixed inset-0 z-[70] md:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Menu aplikasi">
          <div className="absolute inset-0 bg-papua-primary-dark/60 backdrop-blur-sm" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-[2rem] bg-papua-bg pb-[calc(env(safe-area-inset-bottom)+1.25rem)] animate-[sheet_.22s_ease-out]">
            <div className="sticky top-0 z-10 bg-papua-bg/95 backdrop-blur px-5 pt-3 pb-3">
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-papua-primary/20" />
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-serif text-lg font-bold text-papua-primary">Semua Menu</p>
                  {user?.email && <p className="text-xs text-papua-primary/60">{user.email}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="grid place-items-center w-10 h-10 rounded-full bg-white border border-papua-primary/10"
                  aria-label="Tutup menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="px-4 space-y-5">
              {MENU_GROUPS.map((grup, gi) => (
                <section key={grup.title}>
                  <p className="px-1 mb-2 text-[11px] font-bold tracking-wider text-papua-primary/50">{grup.title}</p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {grup.menus.map((m, mi) => {
                      const aktif = m.path === "/" ? pathname === "/" : pathname.startsWith(m.path);
                      // Ubin pertama tiap grup lebih lebar (bento); ubin terakhir mengisi sisa baris
                      const sisa = (grup.menus.length + 1) % 3;
                      const terakhir = mi === grup.menus.length - 1 && mi !== 0;
                      const lebar =
                        mi === 0 ? "col-span-2" : terakhir && sisa === 1 ? "col-span-3" : terakhir && sisa === 2 ? "col-span-2" : "col-span-1";
                      return (
                        <Link
                          key={m.path}
                          href={m.path}
                          className={`${lebar} relative overflow-hidden rounded-2xl p-3 min-h-[84px] flex flex-col justify-between active:scale-[0.97] transition-transform ${mi === 0 ? WARNA_GRUP[gi % WARNA_GRUP.length] : "bg-white text-papua-primary border border-papua-primary/10"} ${aktif ? "ring-2 ring-papua-accent" : ""}`}
                        >
                          <m.icon className="w-5 h-5" />
                          <span className="text-xs font-bold leading-tight">{m.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}

              {onPasang && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onPasang();
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl bg-papua-accent text-papua-primary-dark p-4 text-left"
                >
                  <Download className="w-6 h-6 shrink-0" />
                  <span>
                    <span className="block font-bold text-sm">Pasang Aplikasi di HP</span>
                    <span className="block text-xs opacity-75">Buka SIK-REP langsung dari layar utama</span>
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-papua-red/10 text-papua-red-dark border border-papua-red/20 py-3 font-bold text-sm"
              >
                <LogOut className="w-4 h-4" /> Keluar Sistem
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BILAH NAVIGASI BAWAH */}
      <nav
        className="fixed inset-x-0 bottom-0 z-[60] md:hidden print:hidden border-t border-papua-primary/10 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(62,39,35,0.08)]"
        aria-label="Navigasi utama"
      >
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${BOTTOM_NAV.length}, minmax(0, 1fr))` }}>
          {BOTTOM_NAV.map((item) => {
            const aktif = item.path ? item.match(pathname) : menuOpen;
            const isi = (
              <>
                <span
                  className={`grid place-items-center h-8 w-14 rounded-full transition-colors ${aktif ? "bg-papua-accent text-papua-primary-dark" : "text-papua-primary/55"}`}
                >
                  <item.icon className="w-5 h-5" strokeWidth={aktif ? 2.4 : 2} />
                </span>
                <span className={`text-[11px] leading-none ${aktif ? "font-bold text-papua-primary" : "font-medium text-papua-primary/55"}`}>
                  {item.name}
                </span>
              </>
            );
            const kelas = "flex flex-col items-center justify-center gap-1 pt-2 pb-2 min-h-[60px] w-full";
            return (
              <li key={item.name}>
                {item.path ? (
                  <Link href={item.path} className={kelas} aria-current={aktif ? "page" : undefined}>
                    {isi}
                  </Link>
                ) : (
                  <button type="button" onClick={() => setMenuOpen((v) => !v)} className={kelas} aria-expanded={menuOpen}>
                    {isi}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
