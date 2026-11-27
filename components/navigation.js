import {
  LayoutDashboard,
  BookOpen,
  Book,
  Scale,
  TrendingUp,
  Users,
  WalletCards,
  FileText,
  Coffee,
  ShoppingBag,
  Shirt,
  Home,
  Store,
  Wallet,
  Settings,
  Info,
  BarChart3,
  Menu,
  MonitorSmartphone,
} from "lucide-react";

// Flag untuk mengontrol visibilitas menu SDM & PENGGAJIAN
export const SHOW_SDM_MENU = true;

// Satu sumber menu untuk Sidebar (desktop) dan Menu bawah (HP)
export const MENU_GROUPS = [
  {
    title: "AKUNTANSI & KEUANGAN",
    menus: [
      { name: "Dashboard", path: "/", icon: LayoutDashboard },
      { name: "Jurnal Umum", path: "/jurnal", icon: BookOpen },
      { name: "Buku Besar", path: "/buku-besar", icon: Book },
      { name: "Neraca Saldo", path: "/neraca", icon: Scale },
      { name: "Laba Rugi", path: "/laba-rugi", icon: TrendingUp },
      { name: "Laporan Keuangan", path: "/laporan-keuangan", icon: Wallet },
    ],
  },
  ...(SHOW_SDM_MENU
    ? [
        {
          title: "SDM & PENGGAJIAN",
          menus: [
            { name: "Data Karyawan", path: "/karyawan", icon: Users },
            { name: "Catatan Panjar", path: "/panjar", icon: WalletCards },
            { name: "Rekapan & Slip Gaji", path: "/rekapan-gaji", icon: FileText },
          ],
        },
      ]
    : []),
  {
    title: "UNIT USAHA",
    menus: [
      { name: "Integrasi Kasir", path: "/integrasi-kasir", icon: MonitorSmartphone },
      { name: "Yaswar Cafe", path: "/unit/cafe", icon: Coffee },
      { name: "Toko Sovenir", path: "/unit/sovenir", icon: ShoppingBag },
      { name: "Penyewaan Kostum", path: "/unit/kostum", icon: Shirt },
      { name: "Homestay REP", path: "/unit/homestay", icon: Home },
      { name: "Kios", path: "/unit/kios", icon: Store },
    ],
  },
  {
    title: "SISTEM",
    menus: [
      { name: "Pengaturan Sistem", path: "/pengaturan", icon: Settings },
      { name: "Tentang Aplikasi", path: "/tentang", icon: Info },
    ],
  },
];

// Bilah navigasi bawah (HP). `match` menentukan kapan tab dianggap aktif.
export const BOTTOM_NAV = [
  { name: "Beranda", path: "/", icon: LayoutDashboard, match: (p) => p === "/" },
  { name: "Jurnal", path: "/jurnal", icon: BookOpen, match: (p) => p.startsWith("/jurnal") },
  {
    name: "Laporan",
    path: "/laporan-keuangan",
    icon: BarChart3,
    match: (p) => ["/laporan-keuangan", "/neraca", "/laba-rugi", "/buku-besar"].some((x) => p.startsWith(x)),
  },
  ...(SHOW_SDM_MENU
    ? [
        {
          name: "Gaji",
          path: "/rekapan-gaji",
          icon: FileText,
          match: (p) => ["/rekapan-gaji", "/panjar", "/karyawan"].some((x) => p.startsWith(x)),
        },
      ]
    : []),
  { name: "Menu", path: null, icon: Menu, match: () => false },
];

export const cariJudulHalaman = (pathname) => {
  for (const g of MENU_GROUPS) {
    const m = g.menus.find((x) => (x.path === "/" ? pathname === "/" : pathname.startsWith(x.path)));
    if (m) return m.name;
  }
  return "SIK-REP";
};
