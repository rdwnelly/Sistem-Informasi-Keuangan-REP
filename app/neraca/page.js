"use client";
import { useState, useEffect, useCallback } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { exportToCSV } from "@/lib/export";
import { Printer, Download, RefreshCw, Scale, Filter } from "lucide-react";
import {
  hitungSaldoPeriode,
  isDebitNormal,
  labelPeriode,
  getDaftarTahun,
  NAMA_BULAN,
  URUTAN_TIPE,
} from "@/lib/akuntansi";
import { BentoGrid, Tile, StatTile, PageHeader, ActionChip, Segmented, LoadingTile, EmptyState } from "@/components/ui/Bento";
import FilterPeriode from "@/components/ui/FilterPeriode";

export default function NeracaSaldoPage() {
  const [dataNeraca, setDataNeraca] = useState([]);
  const [totalDebit, setTotalDebit] = useState(0);
  const [totalKredit, setTotalKredit] = useState(0);
  const [loading, setLoading] = useState(true);

  // State untuk Filter Periode
  const dateNow = new Date();
  const [filterTipe, setFilterTipe] = useState("bulanan"); // 'semua', 'bulanan', 'tahunan'
  const [bulan, setBulan] = useState(dateNow.getMonth() + 1);
  const [tahun, setTahun] = useState(dateNow.getFullYear());
  // 'posisi' = saldo kumulatif s.d. akhir periode, 'mutasi' = transaksi periode itu saja
  const [mode, setMode] = useState("posisi");

  const namaBulan = NAMA_BULAN.map((b) => b.toUpperCase());
  const periodeText =
    filterTipe === "semua"
      ? "SEMUA WAKTU"
      : `${labelPeriode(filterTipe, bulan, tahun)}${mode === "posisi" ? " (POSISI AKHIR PERIODE)" : " (MUTASI PERIODE)"}`;

  const fetchNeracaSaldo = useCallback(async () => {
    setLoading(true);
    try {
      const akunSnap = await getDocs(collection(db, "akun"));
      const akunList = akunSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const jurnalSnap = await getDocs(collection(db, "jurnal"));
      const jurnalList = jurnalSnap.docs.map((d) => d.data());

      const saldoAkun = hitungSaldoPeriode(akunList, jurnalList, { filterTipe, bulan, tahun, mode });

      const listAkun = [];
      let tDebit = 0;
      let tKredit = 0;

      saldoAkun.forEach((akun) => {
        const saldo = akun.saldo;
        // Sembunyikan akun yang saldonya 0 pada periode tersebut
        if (saldo === 0) return;

        let nilaiDebit = 0;
        let nilaiKredit = 0;
        // Distribusi saldo ke kolom D/K; saldo minus pindah ke kolom lawan
        if (isDebitNormal(akun.tipe, akun.nama)) {
          if (saldo >= 0) nilaiDebit = saldo;
          else nilaiKredit = Math.abs(saldo);
        } else {
          if (saldo >= 0) nilaiKredit = saldo;
          else nilaiDebit = Math.abs(saldo);
        }

        let deskripsi = akun.nama.toUpperCase();
        if (akun.tipe === "Modal" && saldo < 0 && !akun.isVirtual)
          deskripsi = `${deskripsi} (DEFISIT)`;

        listAkun.push({ ...akun, deskripsi, nilaiDebit, nilaiKredit });
        tDebit += nilaiDebit;
        tKredit += nilaiKredit;
      });

      // Pengurutan: Aset -> Piutang -> Hutang -> Modal -> Pendapatan -> Biaya
      listAkun.sort((a, b) => {
        const wa = URUTAN_TIPE.indexOf(a.tipe);
        const wb = URUTAN_TIPE.indexOf(b.tipe);
        if (wa !== wb) return wa - wb;
        if (a.isVirtual !== b.isVirtual) return a.isVirtual ? 1 : -1;
        return a.nama.localeCompare(b.nama);
      });

      setDataNeraca(listAkun);
      setTotalDebit(tDebit);
      setTotalKredit(tKredit);
    } catch (error) {
      console.error("Gagal memuat Neraca Saldo:", error);
    } finally {
      setLoading(false);
    }
  }, [filterTipe, bulan, tahun, mode]);

  useEffect(() => {
    fetchNeracaSaldo();
  }, [fetchNeracaSaldo]);

  const formatRupiah = (angka) => {
    if (!angka || angka === 0) return "";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(angka);
  };

  const handleExportCSV = () => {
    const dataEkspor = dataNeraca.map((item) => ({
      "NO.AKUN": item.id || "",
      DESKRIPSI: item.deskripsi,
      DEBIT: item.nilaiDebit > 0 ? item.nilaiDebit : "",
      KREDIT: item.nilaiKredit > 0 ? item.nilaiKredit : "",
    }));
    dataEkspor.push({
      "NO.AKUN": "",
      DESKRIPSI: "TOTAL",
      DEBIT: totalDebit,
      KREDIT: totalKredit,
    });
    exportToCSV(
      dataEkspor,
      `Neraca_Saldo_REP_${periodeText.replace(/[ ()]+/g, "_")}`,
    );
  };

  const handlePrint = () => window.print();
  const isBalanced = Math.abs(totalDebit - totalKredit) < 1;

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Neraca Saldo"
        subtitle={`Keseimbangan saldo akun · ${periodeText}`}
        icon={Scale}
        actions={
          <>
            <ActionChip icon={RefreshCw} onClick={fetchNeracaSaldo} disabled={loading}>
              Muat Ulang
            </ActionChip>
            <ActionChip icon={Download} variant="green" onClick={handleExportCSV} disabled={loading || dataNeraca.length === 0}>
              CSV
            </ActionChip>
            <ActionChip icon={Printer} variant="primary" onClick={handlePrint} disabled={loading || dataNeraca.length === 0}>
              Cetak
            </ActionChip>
          </>
        }
      />

      <div className="hidden print:block text-center mb-4 border-b-2 border-black pb-3">
        <h1 className="text-xl font-bold uppercase">Yayasan Rumah Etnik Papua</h1>
        <h2 className="text-lg font-bold uppercase">Neraca Saldo</h2>
        <p className="text-sm uppercase">Periode {periodeText}</p>
      </div>

      <BentoGrid>
        <Tile size="full" tone="soft" className="print:hidden">
          <div className="flex flex-col gap-3">
            <FilterPeriode
              filterTipe={filterTipe}
              setFilterTipe={setFilterTipe}
              bulan={bulan}
              setBulan={setBulan}
              tahun={tahun}
              setTahun={setTahun}
            />
            {filterTipe !== "semua" && (
              <div className="flex flex-col gap-1.5">
                <Segmented
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: "posisi", label: "Posisi s.d. Akhir Periode" },
                    { value: "mutasi", label: "Mutasi Periode Saja" },
                  ]}
                  className="w-fit max-w-full overflow-x-auto"
                />
                <p className="text-xs text-papua-primary/60 leading-relaxed">
                  {mode === "posisi"
                    ? "Aset, Piutang, Hutang, Modal kumulatif sampai akhir periode; Pendapatan & Biaya hanya periode ini. Laba periode lalu tampil sebagai Saldo Laba."
                    : "Hanya transaksi di dalam periode ini (tanpa saldo periode sebelumnya)."}
                </p>
              </div>
            )}
          </div>
        </Tile>

        {loading ? (
          <LoadingTile text="Menghitung Neraca Saldo..." />
        ) : (
          <>
            <Tile size="md" tone={isBalanced ? "green" : "red"} className="print:hidden">
              <div className="flex h-full items-center gap-4">
                <span className="grid place-items-center w-12 h-12 rounded-2xl bg-white/15 shrink-0">
                  <Scale className="w-6 h-6" />
                </span>
                <div>
                  <p className="text-lg font-extrabold leading-tight">{isBalanced ? "Neraca Seimbang" : "Neraca Tidak Seimbang"}</p>
                  <p className="text-sm text-white/80">
                    {isBalanced ? "Total debit dan kredit sudah sama." : `Selisih ${formatRupiah(Math.abs(totalDebit - totalKredit))}`}
                  </p>
                </div>
              </div>
            </Tile>
            <StatTile label="Total Debit" value={formatRupiah(totalDebit) || "Rp 0"} tone="greenSoft" size="xs" className="print:hidden" />
            <StatTile label="Total Kredit" value={formatRupiah(totalKredit) || "Rp 0"} tone="redSoft" size="xs" className="print:hidden" />

            <Tile size="full" padded={false}>
              {dataNeraca.length === 0 ? (
                <EmptyState icon={Scale} title="Tidak ada saldo pada periode ini" />
              ) : (
                <>
                  {/* Tampilan HP: daftar */}
                  <ul className="md:hidden print:hidden divide-y divide-papua-primary/5">
                    {dataNeraca.map((item, index) => (
                      <li key={index} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className={`text-sm font-semibold ${item.isVirtual ? "italic text-papua-primary/60" : ""}`}>{item.deskripsi}</p>
                          <p className="text-[11px] text-papua-primary/45">{item.tipe}</p>
                        </div>
                        <span
                          className={`shrink-0 text-sm font-bold whitespace-nowrap ${item.nilaiDebit > 0 ? "text-papua-green-dark" : "text-papua-red-dark"}`}
                        >
                          <span className="text-[10px] mr-1 opacity-60">{item.nilaiDebit > 0 ? "D" : "K"}</span>
                          {formatRupiah(item.nilaiDebit || item.nilaiKredit)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {/* Tablet/desktop & cetak: tabel */}
                  <div className="hidden md:block print:block overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-papua-primary text-white text-xs uppercase print:bg-white print:text-black">
                        <tr>
                          <th className="px-4 py-3 text-center w-14">No</th>
                          <th className="px-4 py-3 text-left">Akun</th>
                          <th className="px-4 py-3 text-right w-44">Debit</th>
                          <th className="px-4 py-3 text-right w-44">Kredit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-papua-primary/5">
                        {dataNeraca.map((item, index) => (
                          <tr key={index} className="hover:bg-papua-primary/5">
                            <td className="px-4 py-2.5 text-center text-xs text-papua-primary/40">{index + 1}</td>
                            <td className={`px-4 py-2.5 font-medium ${item.isVirtual ? "italic text-papua-primary/60" : ""}`}>{item.deskripsi}</td>
                            <td className="px-4 py-2.5 text-right">{formatRupiah(item.nilaiDebit)}</td>
                            <td className="px-4 py-2.5 text-right">{formatRupiah(item.nilaiKredit)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-papua-primary/5 font-bold">
                        <tr>
                          <td colSpan="2" className="px-4 py-3 text-center uppercase">Total</td>
                          <td className="px-4 py-3 text-right">{formatRupiah(totalDebit)}</td>
                          <td className="px-4 py-3 text-right">{formatRupiah(totalKredit)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </>
              )}
            </Tile>
          </>
        )}
      </BentoGrid>
    </div>
  );
}
