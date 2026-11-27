"use client";
import { useState, useEffect, useCallback } from "react";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { BentoGrid, Tile, TileHeader, StatTile, PageHeader, ActionChip, LoadingTile } from "@/components/ui/Bento";
import FilterPeriode from "@/components/ui/FilterPeriode";
import { exportToCSV } from "@/lib/export";
import {
  Printer,
  Download,
  RefreshCw,
  Filter,
  TrendingUp,
  TrendingDown,
  Info,
  CheckCircle2,
} from "lucide-react";

export default function LabaRugiPage() {
  const [dataPendapatan, setDataPendapatan] = useState([]);
  const [dataBiaya, setDataBiaya] = useState([]);
  const [totalPendapatan, setTotalPendapatan] = useState(0);
  const [totalBiaya, setTotalBiaya] = useState(0);
  const [loading, setLoading] = useState(true);

  const dateNow = new Date();
  // PERBAIKAN: Default diubah menjadi 'bulanan' agar setiap bulan data kosong (mulai buku baru)
  const [filterTipe, setFilterTipe] = useState("bulanan");
  const [bulan, setBulan] = useState(dateNow.getMonth() + 1);
  const [tahun, setTahun] = useState(dateNow.getFullYear());

  const namaBulan = [
    "JANUARI",
    "FEBRUARI",
    "MARET",
    "APRIL",
    "MEI",
    "JUNI",
    "JULI",
    "AGUSTUS",
    "SEPTEMBER",
    "OKTOBER",
    "NOVEMBER",
    "DESEMBER",
  ];

  let periodeText = "SEMUA WAKTU (KUMULATIF)";
  if (filterTipe === "bulanan")
    periodeText = `${namaBulan[bulan - 1]} ${tahun}`;
  if (filterTipe === "tahunan") periodeText = `TAHUN ${tahun}`;

  const fetchLabaRugiDinamis = useCallback(async () => {
    setLoading(true);
    try {
      const akunSnap = await getDocs(collection(db, "akun"));
      const mapAkun = {};
      akunSnap.forEach((doc) => {
        const data = doc.data();
        if (["Pendapatan", "Biaya"].includes(data.tipe)) {
          mapAkun[doc.id] = { id: doc.id, ...data, calculatedSaldo: 0 };
        }
      });

      const qJurnal = query(
        collection(db, "jurnal"),
        orderBy("timestamp", "asc"),
      );
      const jurnalSnap = await getDocs(qJurnal);

      jurnalSnap.forEach((doc) => {
        const trx = doc.data();
        if (!trx.tanggal) return;

        const nominal = Number(trx.nominal) || 0;

        const [trxYearStr, trxMonthStr] = trx.tanggal.split("-");
        const trxYear = parseInt(trxYearStr, 10);
        const trxMonth = parseInt(trxMonthStr, 10);

        if (filterTipe === "bulanan") {
          if (trxMonth !== bulan || trxYear !== tahun) return;
        } else if (filterTipe === "tahunan") {
          if (trxYear !== tahun) return;
        }

        if (trx.akunDebit && trx.akunDebit.id && mapAkun[trx.akunDebit.id]) {
          const idAkun = trx.akunDebit.id;
          if (mapAkun[idAkun].tipe === "Biaya")
            mapAkun[idAkun].calculatedSaldo += nominal;
          if (mapAkun[idAkun].tipe === "Pendapatan")
            mapAkun[idAkun].calculatedSaldo -= nominal;
        }

        if (trx.akunKredit && trx.akunKredit.id && mapAkun[trx.akunKredit.id]) {
          const idAkun = trx.akunKredit.id;
          if (mapAkun[idAkun].tipe === "Pendapatan")
            mapAkun[idAkun].calculatedSaldo += nominal;
          if (mapAkun[idAkun].tipe === "Biaya")
            mapAkun[idAkun].calculatedSaldo -= nominal;
        }
      });

      const listPendapatan = [];
      const listBiaya = [];
      let tPendapatan = 0;
      let tBiaya = 0;

      Object.values(mapAkun).forEach((akun) => {
        if (akun.calculatedSaldo === 0) return;

        if (akun.tipe === "Pendapatan") {
          listPendapatan.push(akun);
          tPendapatan += akun.calculatedSaldo;
        } else if (akun.tipe === "Biaya") {
          listBiaya.push(akun);
          tBiaya += akun.calculatedSaldo;
        }
      });

      listPendapatan.sort((a, b) => a.nama.localeCompare(b.nama));
      listBiaya.sort((a, b) => a.nama.localeCompare(b.nama));

      setDataPendapatan(listPendapatan);
      setDataBiaya(listBiaya);
      setTotalPendapatan(tPendapatan);
      setTotalBiaya(tBiaya);
    } catch (error) {
      console.error("Gagal memuat Laporan Laba Rugi:", error);
    } finally {
      setLoading(false);
    }
  }, [filterTipe, bulan, tahun]);

  useEffect(() => {
    fetchLabaRugiDinamis();
  }, [fetchLabaRugiDinamis]);

  const formatRupiah = (angka) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(angka);

  const labaBersih = totalPendapatan - totalBiaya;
  const isLaba = labaBersih >= 0;

  const handlePrint = () => window.print();

  const marginPersen = totalPendapatan > 0 ? Math.round((labaBersih / totalPendapatan) * 100) : 0;

  const daftarAkun = ({ judul, data, total, warna, ikon: Ikon }) => {
    const maks = Math.max(...data.map((a) => a.calculatedSaldo), 1);
    return (
      <Tile key={judul} size="md" padded={false} className="print:break-inside-avoid">
        <div className="px-4 md:px-5 pt-4 pb-2">
          <TileHeader icon={Ikon} title={judul} subtitle={`${data.length} akun`} className="mb-0" />
        </div>
        {data.length === 0 ? (
          <p className="px-5 pb-5 text-sm italic text-papua-primary/50">Tidak ada aktivitas pada periode ini.</p>
        ) : (
          <ul className="px-4 md:px-5 pb-3 space-y-2.5">
            {data.map((akun) => (
              <li key={akun.id}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="text-papua-primary/80 truncate">{akun.nama}</span>
                  <span className="font-semibold whitespace-nowrap">{formatRupiah(akun.calculatedSaldo)}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-papua-primary/5 overflow-hidden print:hidden">
                  <div className={`h-full rounded-full ${warna}`} style={{ width: `${Math.max(4, (akun.calculatedSaldo / maks) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-between px-4 md:px-5 py-3 bg-papua-primary/5 font-bold text-sm">
          <span>Total {judul}</span>
          <span className="whitespace-nowrap">{formatRupiah(total)}</span>
        </div>
      </Tile>
    );
  };

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Laba Rugi"
        subtitle={`Kinerja keuangan · ${periodeText}`}
        icon={TrendingUp}
        actions={
          <>
            <ActionChip icon={RefreshCw} onClick={fetchLabaRugiDinamis} disabled={loading}>
              Muat Ulang
            </ActionChip>
            <ActionChip icon={Printer} variant="primary" onClick={handlePrint} disabled={loading}>
              Cetak
            </ActionChip>
          </>
        }
      />

      <div className="hidden print:block text-center mb-4 border-b-2 border-black pb-3">
        <h1 className="text-xl font-bold uppercase">Yayasan Rumah Etnik Papua</h1>
        <h2 className="text-lg font-bold uppercase">Laporan Laba Rugi</h2>
        <p className="text-sm uppercase">Periode {periodeText}</p>
      </div>

      <BentoGrid>
        <Tile size="full" tone="soft" className="print:hidden">
          <FilterPeriode
            filterTipe={filterTipe}
            setFilterTipe={setFilterTipe}
            bulan={bulan}
            setBulan={setBulan}
            tahun={tahun}
            setTahun={setTahun}
          />
          <p className="text-xs text-papua-primary/60 mt-2 flex gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            {filterTipe === "semua"
              ? "Mode Semua Waktu: angka selaras dengan saldo akhir di Buku Besar dan Neraca Saldo."
              : "Hanya transaksi di dalam periode terpilih yang dihitung."}
          </p>
        </Tile>

        {loading ? (
          <LoadingTile text="Menghitung Laba Rugi..." />
        ) : (
          <>
            <Tile size="md" rows={2} tone={isLaba ? "green" : "red"}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                    {isLaba ? "Laba Bersih" : "Rugi Bersih"}
                  </span>
                  {isLaba ? <TrendingUp className="w-6 h-6" /> : <TrendingDown className="w-6 h-6" />}
                </div>
                <div>
                  <p className="text-3xl md:text-4xl font-extrabold tracking-tight break-words">{formatRupiah(labaBersih)}</p>
                  <p className="text-sm text-white/80 mt-1">Pendapatan dikurangi biaya · {periodeText}</p>
                </div>
              </div>
            </Tile>
            <StatTile label="Pendapatan" value={formatRupiah(totalPendapatan)} tone="greenSoft" size="xs" icon={TrendingUp} />
            <StatTile label="Biaya" value={formatRupiah(totalBiaya)} tone="redSoft" size="xs" icon={TrendingDown} />
            <StatTile label="Margin Laba" value={`${marginPersen}%`} hint="dari total pendapatan" tone="accent" size="xs" />
            <StatTile label="Akun Aktif" value={`${dataPendapatan.length + dataBiaya.length}`} hint="pendapatan & biaya" tone="soft" size="xs" icon={CheckCircle2} />

            {daftarAkun({ judul: "Pendapatan", data: dataPendapatan, total: totalPendapatan, warna: "bg-papua-green", ikon: TrendingUp })}
            {daftarAkun({ judul: "Biaya", data: dataBiaya, total: totalBiaya, warna: "bg-papua-red", ikon: TrendingDown })}
          </>
        )}
      </BentoGrid>
    </div>
  );
}
