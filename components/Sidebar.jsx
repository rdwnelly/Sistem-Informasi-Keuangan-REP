"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { MENU_GROUPS } from "@/components/navigation";

/**
 * Sidebar untuk tablet/desktop (md ke atas).
 * Di HP navigasi memakai bilah bawah (components/BottomNav.jsx).
 */
export default function Sidebar() {
  const pathname = usePathname();
  const { logout, user } = useAuth();

  const baseClass =
    "flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition-all duration-200 text-sm font-medium ";

  return (
    <aside className="hidden md:flex w-64 bg-papua-primary text-white h-screen fixed left-0 top-0 flex-col z-40 overflow-hidden border-r border-papua-primary-dark/50 print:hidden">
      <div className="absolute inset-0 bg-papua-pattern pointer-events-none mix-blend-overlay"></div>
      <div className="p-5 border-b border-white/10 relative z-10 bg-papua-primary-dark/30">
        <div className="flex items-center gap-3">
          <img
            src="/logo.jpg"
            alt="REP Logo"
            className="w-11 h-11 rounded-2xl object-contain bg-white border-2 border-papua-accent/50 shadow-sm"
          />
          <h1 className="text-lg font-serif font-bold text-white tracking-tight leading-tight">
            Sistem Informasi
            <span className="block text-papua-accent">Keuangan REP</span>
          </h1>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5 scrollbar-hide relative z-10" aria-label="Menu utama">
        {MENU_GROUPS.filter((g) => g.title !== "SISTEM").map((group) => (
          <div key={group.title}>
            <p className="px-3.5 text-[11px] font-semibold text-papua-accent/80 uppercase tracking-wider mb-2">
              {group.title}
            </p>
            <ul className="space-y-1">
              {group.menus.map((item) => {
                const isActive = item.path === "/" ? pathname === "/" : pathname.startsWith(item.path);
                return (
                  <li key={item.name}>
                    <Link
                      href={item.path}
                      aria-current={isActive ? "page" : undefined}
                      className={
                        baseClass +
                        (isActive
                          ? "bg-papua-accent text-papua-primary font-bold shadow-md shadow-papua-accent/20"
                          : "text-white/80 hover:bg-papua-primary-light hover:text-white")
                      }
                    >
                      <item.icon className="w-5 h-5" />
                      {item.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10 relative z-10 bg-papua-primary-dark/20 space-y-1">
        {MENU_GROUPS.find((g) => g.title === "SISTEM")?.menus.map((item) => (
          <Link
            key={item.path}
            href={item.path}
            className={
              baseClass +
              (pathname.startsWith(item.path)
                ? "bg-white/15 text-white font-bold"
                : "text-white/80 hover:bg-papua-primary-light hover:text-white")
            }
          >
            <item.icon className="w-5 h-5" />
            {item.name}
          </Link>
        ))}
        {user?.email && <p className="px-3.5 pt-2 text-[11px] text-white/50 truncate">{user.email}</p>}
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition-all duration-200 text-sm font-medium text-papua-red-light hover:bg-papua-red hover:text-white"
        >
          <LogOut className="w-5 h-5" />
          Keluar Sistem
        </button>
      </div>
    </aside>
  );
}
