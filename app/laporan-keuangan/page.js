"use client";
import { useState, useEffect, useCallback } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Printer,
  TrendingUp,
  Scale,
  Building2,
  BookOpen,
  RefreshCw,
} from "lucide-react";
import { susunLaporanKeuangan, labelPeriode, NAMA_BULAN } from "@/lib/akuntansi";
import { Wallet } from "lucide-react";
import { BentoGrid, Tile, StatTile, PageHeader, ActionChip, Segmented, LoadingTile } from "@/components/ui/Bento";
import FilterPeriode from "@/components/ui/FilterPeriode";

const LAPORAN_KOSONG = {
  labaRugi: { pendapatan: [], beban: [], totalPendapatan: 0, totalBeban: 0, labaBersih: 0 },
  perubahanEkuitas: { modalAwal: 0, setoranModal: 0, saldoAwalPeriode: 0, labaBersih: 0, prive: 0, modalAkhir: 0 },
  posisi: { aset: [], kewajiban: [], totalAset: 0, totalKewajiban: 0, totalEkuitas: 0, totalKewajibanDanEkuitas: 0, selisih: 0 },
};

// Komponen kecil untuk kertas laporan (di luar komponen halaman)
const rp = (angka) => {
  const teks = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(Math.abs(angka || 0));
  return angka < 0 ? `(${teks})` : teks;
};
const Kop = ({ judul, sub }) => (
  <div className="text-center mb-5 pb-3 border-b-2 border-papua-primary print:border-black">
    <p className="font-serif font-black uppercase tracking-widest text-sm md:text-base">Yayasan Rumah Etnik Papua</p>
    <p className="font-bold uppercase text-sm mt-0.5">{judul}</p>
    <p className="text-xs font-semibold uppercase text-papua-primary/60 print:text-black">{sub}</p>
  </div>
);
const Baris = ({ label, nilai, tebal, indent, garis }) => (
  <div className={`flex justify-between gap-3 py-1.5 text-sm ${tebal ? "font-bold" : ""} ${indent ? "pl-3" : ""} ${garis ? "border-t border-papua-primary/15 mt-1 pt-2" : ""}`}>
    <span className="min-w-0">{label}</span>
    <span className="whitespace-nowrap">{rp(nilai)}</span>
  </div>
);
const Total = ({ label, nilai }) => (
  <div className="flex justify-between gap-3 mt-3 px-3 py-3 rounded-2xl bg-papua-primary text-white font-extrabold text-sm print:bg-white print:text-black print:border-y-4 print:border-double print:border-black print:rounded-none">
    <span className="uppercase">{label}</span>
    <span className="whitespace-nowrap">{rp(nilai)}</span>
  </div>
);
const Judul = ({ children }) => <p className="mt-4 mb-1 text-[11px] font-black uppercase tracking-wider text-papua-primary/60 print:text-black">{children}</p>;


export default function LaporanKeuanganSAKPage() {
  const [activeTab, setActiveTab] = useState("labarugi");
  const [loading, setLoading] = useState(true);

  // State untuk Filter Periode
  const dateNow = new Date();
  const [filterTipe, setFilterTipe] = useState("bulanan"); // 'semua', 'bulanan', 'tahunan'
  const [bulan, setBulan] = useState(dateNow.getMonth() + 1);
  const [tahun, setTahun] = useState(dateNow.getFullYear());
  // 'posisi': neraca kumulatif s.d. akhir periode (sesuai SAK EMKM); 'mutasi': transaksi periode saja
  const [mode, setMode] = useState("posisi");

  const namaBulan = NAMA_BULAN.map((b) => b.toUpperCase());
  const periodeSekarang = labelPeriode(filterTipe, bulan, tahun);

  const [laporan, setLaporan] = useState(LAPORAN_KOSONG);

  // Fungsi untuk menarik data dari Jurnal Umum & Akun
  const fetchLaporanData = useCallback(async () => {
    setLoading(true);
    try {
      const akunSnap = await getDocs(collection(db, "akun"));
      const akunList = akunSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const jurnalSnap = await getDocs(collection(db, "jurnal"));
      const jurnalList = jurnalSnap.docs.map((d) => d.data());
      setLaporan(susunLaporanKeuangan(akunList, jurnalList, { filterTipe, bulan, tahun, mode }));
    } catch (error) {
      console.error("Gagal memuat Laporan Keuangan:", error);
    } finally {
      setLoading(false);
    }
  }, [filterTipe, bulan, tahun, mode]);

  useEffect(() => {
    fetchLaporanData();
  }, [fetchLaporanData]);

  const formatRp = (angka) => {
    const teks = new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(Math.abs(angka || 0));
    return angka < 0 ? `(${teks})` : teks;
  };

  const { labaRugi, perubahanEkuitas: dataPerubahanModal, posisi } = laporan;
  const { totalPendapatan, totalBeban, labaBersih } = labaRugi;
  const { totalAset, totalKewajiban, totalEkuitas: totalEkuitasNeraca, totalKewajibanDanEkuitas } = posisi;
  const labelTanggalPosisi =
    filterTipe === "semua"
      ? "POSISI SAAT INI"
      : mode === "posisi"
        ? `POSISI PER AKHIR ${periodeSekarang}`
        : `MUTASI ${periodeSekarang}`;

  const TABS = [
    { value: "labarugi", label: "Laba Rugi" },
    { value: "neraca", label: "Posisi Keuangan" },
    { value: "perubahanmodal", label: "Perubahan Ekuitas" },
    { value: "calk", label: "CALK" },
  ];
  const seimbang = Math.abs(posisi.selisih) < 1;

  return (
    <div className="max-w-7xl mx-auto print:max-w-full">
      <PageHeader
        title="Laporan Keuangan"
        subtitle={`Format SAK EMKM · ${periodeSekarang}`}
        icon={Wallet}
        actions={
          <>
            <ActionChip icon={RefreshCw} onClick={fetchLaporanData} disabled={loading}>
              Muat Ulang
            </ActionChip>
            <ActionChip icon={Printer} variant="primary" onClick={() => window.print()} disabled={loading}>
              Cetak Semua
            </ActionChip>
          </>
        }
      />

      <BentoGrid>
        <Tile size="full" tone="soft" className="print:hidden">
          <div className="flex flex-col gap-2">
            <FilterPeriode
              filterTipe={filterTipe}
              setFilterTipe={setFilterTipe}
              bulan={bulan}
              setBulan={setBulan}
              tahun={tahun}
              setTahun={setTahun}
            />
            {filterTipe !== "semua" && (
              <Segmented
                value={mode}
                onChange={setMode}
                options={[
                  { value: "posisi", label: "Neraca kumulatif (disarankan)" },
                  { value: "mutasi", label: "Mutasi periode saja" },
                ]}
                className="w-fit max-w-full overflow-x-auto"
              />
            )}
          </div>
        </Tile>

        {loading ? (
          <LoadingTile text="Menyusun laporan keuangan..." />
        ) : (
          <>
            <StatTile
              label={labaBersih >= 0 ? "Laba Bersih" : "Rugi Bersih"}
              value={formatRp(labaBersih)}
              hint={periodeSekarang}
              tone={labaBersih >= 0 ? "green" : "red"}
              size="md"
              icon={TrendingUp}
              className="print:hidden"
            />
            <StatTile label="Total Aset" value={formatRp(totalAset)} tone="primary" size="xs" icon={Building2} className="print:hidden" />
            <StatTile label="Kewajiban" value={formatRp(totalKewajiban)} tone="redSoft" size="xs" className="print:hidden" />
            <StatTile label="Ekuitas" value={formatRp(totalEkuitasNeraca)} tone="accent" size="xs" className="print:hidden" />
            <Tile size="xs" tone={seimbang ? "greenSoft" : "redSoft"} className="print:hidden">
              <div className="flex h-full flex-col justify-between gap-2">
                <Scale className="w-5 h-5" />
                <p className="text-sm font-bold leading-tight">{seimbang ? "Neraca seimbang" : `Selisih ${formatRp(posisi.selisih)}`}</p>
              </div>
            </Tile>

            {totalEkuitasNeraca < 0 && (
              <Tile size="full" tone="accentSoft" className="print:hidden">
                <div className="flex flex-col md:flex-row md:items-center gap-3">
                  <div className="flex-1">
                    <p className="font-bold">Ekuitas negatif: kemungkinan ada aset tetap yang belum dicatat</p>
                    <p className="text-sm opacity-80 mt-1 leading-relaxed">
                      Hutang (termasuk pinjaman bank dan hutang tanah) sudah tercatat, tetapi tanah, bangunan, kendaraan, atau peralatan
                      yang dibeli dari hutang tersebut belum ada di pembukuan
                      {posisi.aset.some((a) => a.tetap) ? " seluruhnya" : ""}. Catat nilainya dengan template{" "}
                      <b>Catat Aset Tetap Awal</b> (Debit aset tetap / Kredit Modal Pemilik) agar ekuitas mencerminkan kondisi sebenarnya.
                    </p>
                  </div>
                  <a
                    href={`/jurnal?template=${encodeURIComponent("Catat Aset Tetap Awal")}`}
                    className="shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-papua-primary text-white px-4 py-2.5 text-sm font-bold"
                  >
                    <Building2 className="w-4 h-4" /> Catat Aset Tetap
                  </a>
                </div>
              </Tile>
            )}

            <div className="col-span-2 lg:col-span-4 2xl:col-span-6 -mx-4 px-4 md:mx-0 md:px-0 overflow-x-auto scrollbar-hide print:hidden">
              <Segmented value={activeTab} onChange={setActiveTab} options={TABS} />
            </div>

            {/* LABA RUGI */}
            <Tile size="full" className={`${activeTab === "labarugi" ? "block" : "hidden"} print:block print:break-after-page print:shadow-none print:border-none`}>
              <Kop judul="Laporan Laba Rugi" sub={periodeSekarang} />
              <Judul>Pendapatan</Judul>
              {labaRugi.pendapatan.map((item) => <Baris key={item.nama} label={item.nama} nilai={item.nilai} indent />)}
              <Baris label="Jumlah Pendapatan" nilai={totalPendapatan} tebal garis />
              <Judul>Beban</Judul>
              {labaRugi.beban.map((item) => <Baris key={item.nama} label={item.nama} nilai={item.nilai} indent />)}
              <Baris label="Jumlah Beban" nilai={totalBeban} tebal garis />
              <Total label="Laba (Rugi) Bersih" nilai={labaBersih} />
            </Tile>

            {/* POSISI KEUANGAN */}
            <Tile size="full" className={`${activeTab === "neraca" ? "block" : "hidden"} print:block print:break-after-page print:shadow-none print:border-none`}>
              <Kop judul="Laporan Posisi Keuangan" sub={labelTanggalPosisi} />
              <div className="grid md:grid-cols-2 print:grid-cols-2 gap-x-8">
                <div>
                  <Judul>Aset Lancar</Judul>
                  {posisi.aset.filter((a) => !a.tetap).map((item) => <Baris key={item.nama} label={item.nama} nilai={item.nilai} indent />)}
                  <Baris label="Jumlah Aset Lancar" nilai={posisi.aset.filter((a) => !a.tetap).reduce((x, a) => x + a.nilai, 0)} tebal garis />
                  <Judul>Aset Tetap</Judul>
                  {posisi.aset.some((a) => a.tetap) ? (
                    posisi.aset.filter((a) => a.tetap).map((item) => <Baris key={item.nama} label={item.nama} nilai={item.nilai} indent />)
                  ) : (
                    <p className="pl-3 py-1.5 text-sm italic text-papua-primary/50">Belum ada aset tetap tercatat.</p>
                  )}
                  <Baris label="Jumlah Aset Tetap" nilai={posisi.aset.filter((a) => a.tetap).reduce((x, a) => x + a.nilai, 0)} tebal garis />
                  <Total label="Total Aset" nilai={totalAset} />
                </div>
                <div>
                  <Judul>Kewajiban</Judul>
                  {posisi.kewajiban.map((item) => <Baris key={item.nama} label={item.nama} nilai={item.nilai} indent />)}
                  <Baris label="Total Kewajiban" nilai={totalKewajiban} tebal garis />
                  <Judul>Ekuitas</Judul>
                  <Baris label="Modal Akhir" nilai={totalEkuitasNeraca} indent />
                  <Baris label="Total Ekuitas" nilai={totalEkuitasNeraca} tebal garis />
                  <Total label="Kewajiban + Ekuitas" nilai={totalKewajibanDanEkuitas} />
                </div>
              </div>
            </Tile>

            {/* PERUBAHAN EKUITAS */}
            <Tile size="full" className={`${activeTab === "perubahanmodal" ? "block" : "hidden"} print:block print:break-after-page print:shadow-none print:border-none`}>
              <Kop judul="Laporan Perubahan Ekuitas" sub={periodeSekarang} />
              <Baris label="Modal Awal Periode" nilai={dataPerubahanModal.modalAwal} tebal />
              {dataPerubahanModal.setoranModal !== 0 && (
                <Baris label="Penambahan (Pengurangan) Modal Pemilik" nilai={dataPerubahanModal.setoranModal} indent />
              )}
              {dataPerubahanModal.saldoAwalPeriode !== 0 && (
                <Baris label="Saldo Awal yang Diinput (Single-Entry)" nilai={dataPerubahanModal.saldoAwalPeriode} indent />
              )}
              <Baris label="Laba (Rugi) Bersih" nilai={dataPerubahanModal.labaBersih} indent />
              <Baris label="Prive (Penarikan)" nilai={-dataPerubahanModal.prive} indent />
              <Total label="Modal Akhir" nilai={dataPerubahanModal.modalAkhir} />
            </Tile>

            {/* CALK */}
            <Tile size="full" className={`${activeTab === "calk" ? "block" : "hidden"} print:block print:shadow-none print:border-none`}>
              <Kop judul="Catatan atas Laporan Keuangan" sub={periodeSekarang} />
              <div className="space-y-3 text-sm leading-relaxed text-papua-primary/85">
                <p><b>1. Umum.</b> Yayasan Rumah Etnik Papua menyusun Laporan Keuangan berdasarkan Standar Akuntansi Keuangan Entitas Mikro, Kecil, dan Menengah (SAK EMKM).</p>
                <p><b>2. Kebijakan Akuntansi.</b> Penyusunan laporan keuangan menggunakan dasar akrual (accrual basis) dan kelangsungan usaha (going concern).</p>
                <p><b>3. Kas dan Setara Kas.</b> Kas terdiri dari saldo tunai dan simpanan di bank yang dapat digunakan sewaktu-waktu.</p>
                <p><b>4. Pendapatan dan Beban.</b> Pendapatan diakui saat jasa/barang diserahkan. Beban diakui pada saat terjadinya.</p>
                <p className="text-xs text-papua-primary/60">Laporan ini dihasilkan secara otomatis melalui Sistem Informasi Keuangan Yayasan REP dan divalidasi oleh pembukuan internal.</p>
              </div>
            </Tile>
          </>
        )}
      </BentoGrid>
    </div>
  );
}
