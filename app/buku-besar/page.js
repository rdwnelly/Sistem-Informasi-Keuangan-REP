"use client";
import { useState, useEffect, useCallback } from "react";
import { collection, getDocs } from "firebase/firestore";
import { hitungSaldoPeriode, tanggalHariIni } from "@/lib/akuntansi";
import { BentoGrid, Tile, StatTile, PageHeader, ActionChip, LoadingTile, selectKelas } from "@/components/ui/Bento";
import { db } from "@/lib/firebase";
import { exportToCSV } from "@/lib/export";
import Link from "next/link";
import {
  Wallet,
  RefreshCw,
  Layers,
  Download,
  ExternalLink,
  Printer,
} from "lucide-react";

export default function BukuBesarPage() {
  const [akunData, setAkunData] = useState([]);
  const [loading, setLoading] = useState(true);
  const getCurrentMonthStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const [filterBulan, setFilterBulan] = useState(getCurrentMonthStr());

  // FUNGSI UTAMA: Mengambil dan Menghitung Saldo Secara Dinamis dari Jurnal
  const fetchBukuBesarDinamis = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Ambil Kerangka Semua Akun (dari koleksi 'akun')
      const akunSnap = await getDocs(collection(db, "akun"));
      const mapAkun = {};

      akunSnap.forEach((doc) => {
        const data = doc.data();
        // Set saldo awal perhitungan menjadi 0
        mapAkun[data.nama] = { id: doc.id, ...data, calculatedSaldo: 0 };
      });

      // 2. Ambil Seluruh Riwayat Transaksi (dari koleksi 'jurnal')
      const jurnalSnap = await getDocs(collection(db, "jurnal"));
      const jurnalList = jurnalSnap.docs.map((d) => d.data());

      // 3. Kalkulasi saldo memakai pustaka akuntansi bersama:
      //    akun riil kumulatif s.d. akhir bulan, akun nominal hanya bulan terpilih
      const [thn, bln] = (filterBulan || "").split("-").map(Number);
      const saldoAkun = hitungSaldoPeriode(
        Object.values(mapAkun),
        jurnalList,
        filterBulan
          ? { filterTipe: "bulanan", bulan: bln, tahun: thn, mode: "posisi" }
          : { filterTipe: "semua" },
      ).filter((a) => !a.isVirtual);
      saldoAkun.forEach((a) => {
        mapAkun[a.nama].calculatedSaldo = a.saldo;
      });

      // 4. Ubah format dari Object (Map) kembali menjadi Array untuk dirender ke tabel
      const listAkunFinal = Object.values(mapAkun);
      setAkunData(listAkunFinal);
    } catch (error) {
      console.error("Gagal melakukan agregasi Buku Besar:", error);
    } finally {
      setLoading(false);
    }
  }, [filterBulan]);

  useEffect(() => {
    fetchBukuBesarDinamis();
  }, [fetchBukuBesarDinamis]);

  const formatRupiah = (angka) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(angka);
  };

  // Mengelompokkan data berdasarkan tipe akun agar rapi di UI
  const groupedAkun = akunData.reduce((acc, curr) => {
    if (!acc[curr.tipe]) acc[curr.tipe] = [];
    acc[curr.tipe].push(curr);
    return acc;
  }, {});

  // Urutan render sesuai standar Laporan Keuangan Yayasan
  const orderTipe = ["Aset", "Piutang", "Hutang", "Modal", "Pendapatan", "Biaya"];

  const handleExportCSV = () => {
    const dataEkspor = [];
    orderTipe.forEach((tipe) => {
      const daftarAkun = groupedAkun[tipe];
      if (daftarAkun && daftarAkun.length > 0) {
        let subtotal = 0;
        daftarAkun.forEach((akun) => {
          dataEkspor.push({
            "Kelompok Akun": tipe,
            "Nama Akun": akun.nama,
            "Saldo Akhir (Real-Time)": akun.calculatedSaldo || 0,
          });
          subtotal += akun.calculatedSaldo || 0;
        });
        dataEkspor.push({
          "Kelompok Akun": `TOTAL ${tipe.toUpperCase()}`,
          "Nama Akun": "",
          "Saldo Akhir (Real-Time)": subtotal,
        });
        dataEkspor.push({
          "Kelompok Akun": "",
          "Nama Akun": "",
          "Saldo Akhir (Real-Time)": "",
        });
      }
    });

    exportToCSV(dataEkspor, `Buku_Besar_REP_${filterBulan || "Semua"}_${tanggalHariIni()}`);
  };

  const handlePrint = () => {
    window.print();
  };

  const NADA_TIPE = {
    Aset: "primary",
    Piutang: "soft",
    Hutang: "redSoft",
    Modal: "accentSoft",
    Pendapatan: "greenSoft",
    Biaya: "soft",
  };
  const labelBulan = filterBulan
    ? new Date(`${filterBulan}-01T00:00:00`).toLocaleDateString("id-ID", { month: "long", year: "numeric" })
    : "Seluruh Waktu";

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Buku Besar"
        subtitle={`Saldo per akun · ${labelBulan}`}
        icon={Layers}
        actions={
          <>
            <input
              type="month"
              value={filterBulan}
              onChange={(e) => setFilterBulan(e.target.value)}
              className={`${selectKelas} shrink-0`}
              aria-label="Pilih bulan"
            />
            <ActionChip icon={RefreshCw} onClick={fetchBukuBesarDinamis} disabled={loading}>
              Sinkronkan
            </ActionChip>
            <ActionChip icon={Download} variant="green" onClick={handleExportCSV} disabled={loading || akunData.length === 0}>
              CSV
            </ActionChip>
            <ActionChip icon={Printer} variant="primary" onClick={handlePrint} disabled={loading || akunData.length === 0}>
              Cetak
            </ActionChip>
          </>
        }
      />

      {/* Kop khusus cetak */}
      <div className="hidden print:block text-center mb-6 border-b-2 border-black pb-3">
        <h1 className="text-xl font-bold uppercase">Yayasan Rumah Etnik Papua</h1>
        <h2 className="text-lg font-bold uppercase">Laporan Buku Besar</h2>
        <p className="text-sm">Periode: {labelBulan}</p>
      </div>

      {loading && akunData.length === 0 ? (
        <BentoGrid>
          <LoadingTile text="Menghitung Buku Besar..." />
        </BentoGrid>
      ) : (
        <BentoGrid>
          {/* Ringkasan total per kelompok */}
          {orderTipe.map((tipe) => {
            const daftar = groupedAkun[tipe] || [];
            const total = daftar.reduce((sum, a) => sum + (a.calculatedSaldo || 0), 0);
            return (
              <StatTile
                key={`ring-${tipe}`}
                label={tipe}
                value={formatRupiah(total)}
                hint={`${daftar.filter((a) => a.calculatedSaldo).length} akun aktif`}
                tone={NADA_TIPE[tipe]}
                size="xs"
                className="print:hidden"
              />
            );
          })}

          <Tile size="full" tone="soft" className="print:hidden">
            <p className="text-xs text-papua-primary/70 leading-relaxed">
              Akun Aset, Piutang, Hutang, dan Modal ditampilkan kumulatif sampai akhir bulan terpilih; Pendapatan dan Biaya hanya
              bulan terpilih. Ketuk nama akun untuk melihat e-Statement (mutasi lengkap).
            </p>
          </Tile>

          {/* Daftar akun per kelompok */}
          {orderTipe.map((tipe) => {
            const daftarAkun = groupedAkun[tipe];
            if (!daftarAkun || daftarAkun.length === 0) return null;
            const totalKategori = daftarAkun.reduce((sum, akun) => sum + (akun.calculatedSaldo || 0), 0);
            const panjang = daftarAkun.length > 6;
            return (
              <Tile key={tipe} size={panjang ? "md" : "md"} padded={false} className={`print:break-inside-avoid ${panjang ? "lg:row-span-2" : ""}`}>
                <div className="flex items-center justify-between px-4 md:px-5 pt-4 pb-2">
                  <h2 className="font-sans font-bold text-[15px]">{tipe}</h2>
                  <span className="text-[11px] font-bold text-papua-primary/50">{daftarAkun.length} akun</span>
                </div>
                <ul className="divide-y divide-papua-primary/5">
                  {daftarAkun.map((akun) => (
                    <li key={akun.id}>
                      <Link
                        href={`/buku-besar/${akun.id}`}
                        className="flex items-center justify-between gap-3 px-4 md:px-5 py-2.5 hover:bg-papua-primary/5 active:bg-papua-primary/10"
                      >
                        <span className="text-sm text-papua-primary/85 min-w-0 truncate">{akun.nama}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-sm font-semibold whitespace-nowrap ${akun.calculatedSaldo < 0 ? "text-papua-red" : akun.calculatedSaldo === 0 ? "text-papua-primary/35" : ""}`}
                          >
                            {formatRupiah(akun.calculatedSaldo)}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-papua-primary/30 print:hidden" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center justify-between px-4 md:px-5 py-3 bg-papua-primary/5 font-bold text-sm">
                  <span>Total {tipe}</span>
                  <span className="whitespace-nowrap">{formatRupiah(totalKategori)}</span>
                </div>
              </Tile>
            );
          })}
        </BentoGrid>
      )}
    </div>
  );
}
