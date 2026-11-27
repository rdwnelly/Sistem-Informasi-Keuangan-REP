/**
 * ============================================================================
 * KIT UI BENTO SIK-REP
 * ============================================================================
 * Tata letak modular berbentuk ubin (tile) dengan ukuran bervariasi.
 * Mobile-first: 2 kolom di HP & tablet, 4 kolom di laptop (lg), 6 kolom di layar lebar (2xl).
 *
 * Ukuran ubin (size):
 *   "xs"   : 1 kolom di semua layar (ubin statistik kecil)
 *   "sm"   : 1 kolom HP, 2 kolom laptop
 *   "md"   : 2 kolom HP, 2 laptop, 3 layar lebar (setengah layar)
 *   "lg"   : 2 kolom HP, 4 laptop, 4 layar lebar
 *   "side" : 2 kolom HP, 4 laptop, 2 layar lebar (ubin samping)
 *   "full" : selebar grid
 */
import Link from "next/link";

const UKURAN = {
  xs: "col-span-1",
  sm: "col-span-1 lg:col-span-2",
  md: "col-span-2 lg:col-span-2 2xl:col-span-3",
  lg: "col-span-2 lg:col-span-4 2xl:col-span-4",
  side: "col-span-2 lg:col-span-4 2xl:col-span-2",
  full: "col-span-2 lg:col-span-4 2xl:col-span-6",
};

const BARIS = {
  1: "",
  2: "lg:row-span-2",
  3: "lg:row-span-3",
};

const NADA = {
  default: "bg-white border border-papua-primary/10 text-papua-primary",
  primary: "bg-papua-primary text-white border border-papua-primary-dark",
  dark: "bg-papua-primary-dark text-white border border-black/20",
  accent: "bg-papua-accent text-papua-primary-dark border border-papua-accent-dark/30",
  green: "bg-papua-green text-white border border-papua-green-dark",
  red: "bg-papua-red text-white border border-papua-red-dark",
  soft: "bg-[#F5EFE6] text-papua-primary border border-papua-primary/10",
  greenSoft: "bg-papua-green/10 text-papua-green-dark border border-papua-green/25",
  redSoft: "bg-papua-red/10 text-papua-red-dark border border-papua-red/25",
  accentSoft: "bg-papua-accent/15 text-papua-primary-dark border border-papua-accent/40",
};

const BERPOLA = new Set(["primary", "dark", "green", "red"]);

export function BentoGrid({ children, className = "" }) {
  return (
    <div className={`grid grid-cols-2 lg:grid-cols-4 2xl:grid-cols-6 gap-3 md:gap-4 auto-rows-auto ${className}`}>
      {children}
    </div>
  );
}

export function Tile({ size = "md", rows = 1, tone = "default", className = "", padded = true, children, href, onClick, as }) {
  const kelas = `relative overflow-hidden rounded-3xl shadow-sm ${UKURAN[size] || UKURAN.md} ${BARIS[rows] || ""} ${NADA[tone] || NADA.default} ${padded ? "p-4 md:p-5" : ""} ${href || onClick ? "transition-transform active:scale-[0.98] hover:shadow-md" : ""} ${className}`;
  const isi = (
    <>
      {BERPOLA.has(tone) && <div className="absolute inset-0 bg-papua-pattern text-white pointer-events-none" aria-hidden="true" />}
      <div className="relative h-full">{children}</div>
    </>
  );
  if (href) return <Link href={href} className={`block ${kelas}`}>{isi}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={`text-left ${kelas}`}>{isi}</button>;
  const Komponen = as || "div";
  return <Komponen className={kelas}>{isi}</Komponen>;
}

export function TileHeader({ icon: Icon, title, subtitle, action, className = "" }) {
  return (
    <div className={`flex items-start justify-between gap-3 mb-3 ${className}`}>
      <div className="flex items-center gap-2.5 min-w-0">
        {Icon && (
          <span className="shrink-0 grid place-items-center w-9 h-9 rounded-2xl bg-current/10">
            <Icon className="w-[18px] h-[18px]" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-sans font-bold text-[15px] leading-tight truncate">{title}</h2>
          {subtitle && <p className="text-xs opacity-70 leading-snug mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Ubin angka ringkas: label kecil di atas, nilai besar, keterangan opsional */
export function StatTile({ label, value, icon: Icon, hint, tone = "default", size = "xs", rows = 1, loading = false, href, className = "" }) {
  return (
    <Tile size={size} rows={rows} tone={tone} href={href} className={`flex flex-col ${className}`}>
      <div className="flex flex-col h-full justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider opacity-75 leading-tight">{label}</span>
          {Icon && <Icon className="w-5 h-5 opacity-70 shrink-0" />}
        </div>
        <div>
          {loading ? (
            <div className="h-7 w-3/4 rounded-lg bg-current/15 animate-pulse" />
          ) : (
            <p
              className={`${String(value).length > 15 ? "text-base md:text-xl" : "text-xl md:text-2xl"} font-extrabold tracking-tight leading-tight break-words`}
            >
              {value}
            </p>
          )}
          {hint && <p className="text-[11px] opacity-70 mt-1 leading-snug">{hint}</p>}
        </div>
      </div>
    </Tile>
  );
}

/** Judul halaman ringkas (mobile-first) dengan aksi yang bisa digeser horizontal di HP */
export function PageHeader({ title, subtitle, icon: Icon, actions, className = "" }) {
  return (
    <div className={`mb-4 md:mb-6 print:hidden ${className}`}>
      <div className="flex items-center gap-3">
        {Icon && (
          <span className="hidden md:grid shrink-0 place-items-center w-11 h-11 rounded-2xl bg-papua-primary text-papua-accent">
            <Icon className="w-5 h-5" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-xl md:text-2xl font-bold text-papua-primary leading-tight">{title}</h1>
          {subtitle && <p className="text-sm text-papua-primary/60 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {actions && (
        <div className="mt-3 -mx-4 px-4 md:mx-0 md:px-0 flex gap-2 overflow-x-auto scrollbar-hide md:flex-wrap">
          {actions}
        </div>
      )}
    </div>
  );
}

const VARIAN_TOMBOL = {
  primary: "bg-papua-primary text-white hover:bg-papua-primary-light",
  accent: "bg-papua-accent text-papua-primary-dark hover:bg-papua-accent-dark hover:text-white",
  green: "bg-papua-green text-white hover:bg-papua-green-dark",
  red: "bg-papua-red text-white hover:bg-papua-red-dark",
  ghost: "bg-white text-papua-primary border border-papua-primary/15 hover:bg-papua-primary/5",
};

/** Tombol pil (chip) untuk baris aksi */
export function ActionChip({ icon: Icon, children, variant = "ghost", className = "", ...props }) {
  return (
    <button
      type="button"
      className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-50 ${VARIAN_TOMBOL[variant] || VARIAN_TOMBOL.ghost} ${className}`}
      {...props}
    >
      {Icon && <Icon className="w-4 h-4" />}
      {children}
    </button>
  );
}

/** Pilihan segmen (mis. Bulanan/Tahunan/Semua) */
export function Segmented({ value, onChange, options, className = "" }) {
  return (
    <div className={`inline-flex p-1 rounded-2xl bg-papua-primary/5 border border-papua-primary/10 ${className}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${value === o.value ? "bg-white text-papua-primary shadow-sm" : "text-papua-primary/60 hover:text-papua-primary"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const inputKelas =
  "w-full rounded-2xl border border-papua-primary/15 bg-white px-4 py-3 text-base md:text-sm text-papua-primary outline-none focus:border-papua-accent focus:ring-2 focus:ring-papua-accent/40";

export const selectKelas =
  "rounded-2xl border border-papua-primary/15 bg-white px-3 py-2.5 text-sm font-semibold text-papua-primary outline-none focus:ring-2 focus:ring-papua-accent/40";

export function Field({ label, children, hint, className = "" }) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      <span className="text-xs font-bold uppercase tracking-wide text-papua-primary/70">{label}</span>
      {children}
      {hint && <span className="block text-xs text-papua-primary/60">{hint}</span>}
    </label>
  );
}

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 text-papua-primary/60">
      {Icon && <Icon className="w-10 h-10 mb-3 opacity-40" />}
      <p className="font-semibold text-papua-primary/80">{title}</p>
      {children && <div className="text-sm mt-1">{children}</div>}
    </div>
  );
}

export function LoadingTile({ size = "full", text = "Memuat data..." }) {
  return (
    <Tile size={size} className="flex items-center justify-center min-h-40">
      <div className="flex flex-col items-center gap-3 text-papua-primary/60 text-sm">
        <div className="w-9 h-9 border-4 border-papua-accent/30 border-t-papua-accent rounded-full animate-spin" />
        {text}
      </div>
    </Tile>
  );
}

/** Banner status (sukses / galat / info) */
export function StatusBanner({ status, onClose }) {
  if (!status?.message) return null;
  const nada =
    status.type === "error"
      ? "bg-papua-red/10 border-papua-red/30 text-papua-red-dark"
      : status.type === "success"
        ? "bg-papua-green/10 border-papua-green/30 text-papua-green-dark"
        : "bg-papua-accent/15 border-papua-accent/40 text-papua-primary";
  return (
    <div className={`mb-4 rounded-2xl border px-4 py-3 text-sm font-medium flex items-start gap-3 ${nada}`} role="status">
      <span className="flex-1">{status.message}</span>
      {onClose && (
        <button type="button" onClick={onClose} className="opacity-60 hover:opacity-100" aria-label="Tutup">
          ✕
        </button>
      )}
    </div>
  );
}
