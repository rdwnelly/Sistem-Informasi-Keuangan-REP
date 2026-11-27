"use client";
import { useState, useEffect, useCallback } from "react";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Activity,
  RefreshCw,
  ArrowRight,
  BarChart3,
  PieChart as PieIcon,
  BookOpenCheck,
  FileBarChart,
  LayoutDashboard,
  Scale,
  FileText,
  WalletCards,
} from "lucide-react";
import { BentoGrid, Tile, TileHeader, StatTile, PageHeader, ActionChip, EmptyState } from "@/components/ui/Bento";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const COLORS = [
  "#2563eb",
  "#16a34a",
  "#eab308",
  "#dc2626",
  "#9333ea",
  "#0891b2",
  "#f97316",
];

const formatRupiah = (angka) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(angka);

const formatTanggal = (tgl) =>
  new Date(tgl).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const CustomBarTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-4 border border-gray-200 shadow-lg rounded-xl">
        <p className="font-bold text-gray-800 mb-2">
          {label} {new Date().getFullYear()}
        </p>
        {payload.map((entry, index) => (
          <p
            key={index}
            className="text-sm font-medium"
            style={{ color: entry.color }}
          >
            {entry.name}: {formatRupiah(entry.value)}
          </p>
        ))}
        <div className="mt-2 pt-2 border-t border-gray-100">
          <p className="text-sm font-bold text-gray-700">
            Laba Kotor: {formatRupiah(payload[0].value - payload[1].value)}
          </p>
        </div>
      </div>
    );
  }
  return null;
};

const CustomPieTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3 border border-gray-200 shadow-lg rounded-xl">
        <p className="font-bold text-gray-800">{payload[0].name}</p>
        <p className="text-sm font-medium text-papua-primary mt-1">
          Total: {formatRupiah(payload[0].value)}
        </p>
      </div>
    );
  }
  return null;
};

export default function Dashboard() {
  const [riwayat, setRiwayat] = useState([]);
  const [dataBar, setDataBar] = useState([]);
  const [dataPie, setDataPie] = useState([]);
  const [stats, setStats] = useState({
    totalKas: 0,
    pendapatanBulanIni: 0,
    biayaBulanIni: 0,
  });
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const akunSnap = await getDocs(collection(db, "akun"));
      const mapAkun = {};
      akunSnap.forEach((doc) => {
        mapAkun[doc.data().nama] = doc.data().tipe;
      });

      const namaBulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
      const currentYear = new Date().getFullYear();
      const strukturBulanan = namaBulan.map((bulan) => ({
        name: bulan,
        Pendapatan: 0,
        Biaya: 0,
      }));

      const distribusiPendapatan = {
        "Yaswar Cafe": 0,
        "Toko Sovenir": 0,
        "Penyewaan Kostum": 0,
        "Kios REP": 0,
        "Jasa Fotografer": 0,
        "Lain-lain": 0,
      };

      const qJurnal = query(
        collection(db, "jurnal"),
        orderBy("timestamp", "desc"),
      );
      const jurnalSnap = await getDocs(qJurnal);

      const dataRiwayat = [];
      let totalKasSementara = 0;
      let totalPendapatan = 0;
      let totalBiaya = 0;

      const currentMonth = new Date().getMonth();

      jurnalSnap.forEach((doc) => {
        const trx = { id: doc.id, ...doc.data() };
        dataRiwayat.push(trx); 

        const nominal = Number(trx.nominal) || 0;
        const debitNama = trx.akunDebit?.nama;
        const kreditNama = trx.akunKredit?.nama;
        const trxDate = new Date(trx.tanggal);
        const trxYear = trxDate.getFullYear();
        const trxMonthIndex = trxDate.getMonth();

        // Kas
        if (debitNama && debitNama.toUpperCase().includes("KAS")) {
          totalKasSementara += nominal;
        }
        if (kreditNama && kreditNama.toUpperCase().includes("KAS")) {
          totalKasSementara -= nominal;
        }

        // Metrik Bulan Berjalan
        // (neto: koreksi di sisi berlawanan ikut mengurangi, sama seperti grafik & Laba Rugi)
        if (trxDate.getMonth() === currentMonth && trxYear === currentYear) {
          if (kreditNama && mapAkun[kreditNama] === "Pendapatan") totalPendapatan += nominal;
          if (debitNama && mapAkun[debitNama] === "Pendapatan") totalPendapatan -= nominal;
          if (debitNama && mapAkun[debitNama] === "Biaya") totalBiaya += nominal;
          if (kreditNama && mapAkun[kreditNama] === "Biaya") totalBiaya -= nominal;
        }

        // Bar Chart
        if (trxYear === currentYear) {
          if (kreditNama && mapAkun[kreditNama] === "Pendapatan")
            strukturBulanan[trxMonthIndex].Pendapatan += nominal;
          if (debitNama && mapAkun[debitNama] === "Pendapatan")
            strukturBulanan[trxMonthIndex].Pendapatan -= nominal;

          if (debitNama && mapAkun[debitNama] === "Biaya")
            strukturBulanan[trxMonthIndex].Biaya += nominal;
          if (kreditNama && mapAkun[kreditNama] === "Biaya")
            strukturBulanan[trxMonthIndex].Biaya -= nominal;
        }

        // Pie Chart
        if (kreditNama && mapAkun[kreditNama] === "Pendapatan") {
          if (kreditNama.includes("Yaswar Cafe"))
            distribusiPendapatan["Yaswar Cafe"] += nominal;
          else if (kreditNama.includes("Sovenir"))
            distribusiPendapatan["Toko Sovenir"] += nominal;
          else if (kreditNama.includes("Kostum"))
            distribusiPendapatan["Penyewaan Kostum"] += nominal;
          else if (kreditNama.includes("Kios"))
            distribusiPendapatan["Kios REP"] += nominal;
          else if (kreditNama.includes("Fotografer"))
            distribusiPendapatan["Jasa Fotografer"] += nominal;
          else distribusiPendapatan["Lain-lain"] += nominal;
        }
      });

      const pieArray = Object.keys(distribusiPendapatan)
        .map((key) => ({ name: key, value: distribusiPendapatan[key] }))
        .filter((item) => item.value > 0)
        .sort((a, b) => b.value - a.value);

      setDataBar(strukturBulanan);
      setDataPie(pieArray);
      setRiwayat(dataRiwayat);
      setStats({
        totalKas: totalKasSementara,
        pendapatanBulanIni: totalPendapatan,
        biayaBulanIni: totalBiaya,
      });
    } catch (error) {
      console.error("Gagal memuat data dashboard:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const labaBulanIni = stats.pendapatanBulanIni - stats.biayaBulanIni;
  const namaBulanIni = new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const tanggalHariIni = new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Beranda"
        subtitle={`${tanggalHariIni} · Yayasan Rumah Etnik Papua`}
        icon={LayoutDashboard}
        actions={
          <ActionChip icon={RefreshCw} onClick={fetchDashboardData} disabled={loading} className={loading ? "[&>svg]:animate-spin" : ""}>
            Segarkan
          </ActionChip>
        }
      />

      <BentoGrid>
        {/* KAS — ubin utama */}
        <Tile size="md" rows={2} tone="primary" className="min-h-44 md:min-h-0">
          <div className="flex h-full flex-col justify-between gap-6">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-papua-accent">Total Kas Aktif</span>
              <span className="grid place-items-center w-10 h-10 rounded-2xl bg-white/10">
                <Wallet className="w-5 h-5 text-papua-accent" />
              </span>
            </div>
            <div>
              {loading ? (
                <div className="h-10 w-2/3 rounded-xl bg-white/15 animate-pulse" />
              ) : (
                <p className="text-3xl md:text-4xl font-extrabold tracking-tight break-words">{formatRupiah(stats.totalKas)}</p>
              )}
              <p className="text-xs text-white/60 mt-2">Akumulasi seluruh mutasi akun KAS</p>
            </div>
            <Link
              href="/jurnal"
              className="inline-flex w-fit items-center gap-2 rounded-full bg-papua-accent px-4 py-2 text-sm font-bold text-papua-primary-dark active:scale-95 transition-transform"
            >
              <BookOpenCheck className="w-4 h-4" /> Catat Transaksi
            </Link>
          </div>
        </Tile>

        <StatTile
          label="Pendapatan"
          hint={namaBulanIni}
          value={formatRupiah(stats.pendapatanBulanIni)}
          icon={TrendingUp}
          tone="greenSoft"
          loading={loading}
          size="xs"
          href="/laba-rugi"
        />
        <StatTile
          label="Pengeluaran"
          hint={namaBulanIni}
          value={formatRupiah(stats.biayaBulanIni)}
          icon={TrendingDown}
          tone="redSoft"
          loading={loading}
          size="xs"
          href="/laba-rugi"
        />
        <StatTile
          label={labaBulanIni >= 0 ? "Laba Bulan Ini" : "Rugi Bulan Ini"}
          hint="Pendapatan − pengeluaran"
          value={formatRupiah(labaBulanIni)}
          icon={Activity}
          tone={labaBulanIni >= 0 ? "accent" : "red"}
          loading={loading}
          size="md"
          className="2xl:col-span-2"
        />

        {/* AKSI CEPAT */}
        {[
          { href: "/laporan-keuangan", label: "Laporan Keuangan", icon: FileBarChart, tone: "soft" },
          { href: "/neraca", label: "Neraca Saldo", icon: Scale, tone: "soft" },
          { href: "/rekapan-gaji", label: "Slip Gaji", icon: FileText, tone: "soft" },
          { href: "/panjar", label: "Catat Panjar", icon: WalletCards, tone: "soft" },
        ].map((a) => (
          <Tile key={a.href} size="xs" tone={a.tone} href={a.href} className="min-h-24">
            <div className="flex h-full flex-col justify-between gap-3">
              <a.icon className="w-6 h-6" />
              <span className="text-sm font-bold leading-tight">{a.label}</span>
            </div>
          </Tile>
        ))}

        {/* GRAFIK ARUS KAS */}
        <Tile size="lg">
          <TileHeader icon={BarChart3} title={`Arus Kas ${new Date().getFullYear()}`} subtitle="Pendapatan vs biaya per bulan" />
          <div className="h-56 md:h-72 -ml-2">
            {loading ? (
              <div className="h-full rounded-2xl bg-papua-primary/5 animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dataBar} margin={{ top: 10, right: 4, left: 0, bottom: 0 }} barGap={2}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#efe8df" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#8d7b74" }} interval={0} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={44}
                    tick={{ fontSize: 10, fill: "#8d7b74" }}
                    tickFormatter={(value) => `${(value / 1000000).toLocaleString("id-ID")}jt`}
                  />
                  <RechartsTooltip content={<CustomBarTooltip />} cursor={{ fill: "rgba(78,52,46,0.05)" }} />
                  <Bar dataKey="Pendapatan" fill="#2E7D32" radius={[6, 6, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="Biaya" fill="#C62828" radius={[6, 6, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex gap-4 text-xs font-semibold text-papua-primary/70 mt-2">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-papua-green" />Pendapatan</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-papua-red" />Biaya</span>
          </div>
        </Tile>

        {/* KONTRIBUSI UNIT */}
        <Tile size="side">
          <TileHeader icon={PieIcon} title="Kontribusi Unit" subtitle="Sumber pendapatan terbesar" />
          {loading ? (
            <div className="h-48 rounded-2xl bg-papua-primary/5 animate-pulse" />
          ) : dataPie.length > 0 ? (
            <div className="flex flex-row 2xl:flex-col items-center gap-4">
              <div className="h-36 w-36 2xl:h-44 2xl:w-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={dataPie} cx="50%" cy="50%" innerRadius="58%" outerRadius="100%" paddingAngle={3} dataKey="value" stroke="none">
                      {dataPie.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip content={<CustomPieTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex-1 w-full space-y-1.5">
                {dataPie.map((entry, index) => {
                  const total = dataPie.reduce((a, b) => a + b.value, 0) || 1;
                  return (
                    <li key={entry.name} className="flex items-center gap-2 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                      <span className="flex-1 truncate font-medium text-papua-primary/80">{entry.name}</span>
                      <span className="font-bold">{Math.round((entry.value / total) * 100)}%</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <EmptyState icon={PieIcon} title="Belum ada data pendapatan" />
          )}
        </Tile>

        {/* RIWAYAT TERBARU */}
        <Tile size="full" padded={false}>
          <div className="p-4 md:p-5 pb-2 md:pb-3">
            <TileHeader
              icon={Activity}
              title="Transaksi Terbaru"
              subtitle={`${riwayat.length} transaksi tercatat`}
              className="mb-0"
              action={
                <Link href="/jurnal" className="flex items-center gap-1 text-xs font-bold text-papua-primary/70 hover:text-papua-primary">
                  Semua <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              }
            />
          </div>
          {loading ? (
            <div className="flex justify-center p-10">
              <RefreshCw className="w-6 h-6 text-papua-accent animate-spin" />
            </div>
          ) : riwayat.length === 0 ? (
            <EmptyState icon={Activity} title="Belum ada transaksi" />
          ) : (
            <ul className="divide-y divide-papua-primary/5">
              {riwayat.slice(0, 8).map((trx) => {
                const masuk = trx.akunDebit?.nama?.toUpperCase().includes("KAS");
                const keluar = trx.akunKredit?.nama?.toUpperCase().includes("KAS");
                return (
                  <li key={trx.id} className="flex items-center gap-3 px-4 md:px-5 py-3">
                    <span
                      className={`grid place-items-center w-10 h-10 rounded-2xl shrink-0 ${masuk ? "bg-papua-green/10 text-papua-green" : keluar ? "bg-papua-red/10 text-papua-red" : "bg-papua-primary/5 text-papua-primary/60"}`}
                    >
                      {masuk ? <TrendingUp className="w-4 h-4" /> : keluar ? <TrendingDown className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{trx.keterangan}</p>
                      <p className="text-xs text-papua-primary/55 truncate">
                        {formatTanggal(trx.tanggal)} · {trx.akunDebit?.nama || "—"} / {trx.akunKredit?.nama || "—"}
                      </p>
                    </div>
                    <span className={`text-sm font-bold whitespace-nowrap ${masuk ? "text-papua-green" : keluar ? "text-papua-red" : ""}`}>
                      {masuk ? "+" : keluar ? "−" : ""}
                      {formatRupiah(trx.nominal)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Tile>
      </BentoGrid>
    </div>
  );
}
