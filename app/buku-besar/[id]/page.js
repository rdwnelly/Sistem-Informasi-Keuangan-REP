'use client';
import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { doc, getDoc, collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { exportToCSV } from '@/lib/export';
import { ArrowLeft, Download, Printer, RefreshCw, FileText } from 'lucide-react';
import { isDebitNormal, TIPE_RIIL } from '@/lib/akuntansi';
import { BentoGrid, Tile, StatTile, PageHeader, ActionChip, LoadingTile, EmptyState, selectKelas } from '@/components/ui/Bento';

export default function DetailBukuBesarPage() {
  const { id: akunId } = useParams();
  
  const [akunData, setAkunData] = useState(null);
  const [mutasi, setMutasi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saldoAwal, setSaldoAwal] = useState(0);

  const getCurrentMonthStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const [filterBulan, setFilterBulan] = useState(getCurrentMonthStr());

  const fetchDetailAkun = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Ambil Informasi Identitas Akun
      const akunRef = doc(db, 'akun', akunId);
      const akunSnap = await getDoc(akunRef);
      
      if (!akunSnap.exists()) {
        setLoading(false);
        return;
      }
      const dataAkun = { id: akunSnap.id, ...akunSnap.data() };
      setAkunData(dataAkun);

      // 2. Ambil Seluruh Riwayat Jurnal
      const qJurnal = query(collection(db, 'jurnal'), orderBy('timestamp', 'asc'));
      const jurnalSnap = await getDocs(qJurnal);
      
      const riwayat = [];
      // Normal Balance: Aset, Piutang, Biaya (dan akun KAS) bertambah di Debit. Sisanya bertambah di Kredit.
      const debitNormal = isDebitNormal(dataAkun.tipe, dataAkun.nama);
      // Akun riil membawa saldo dari bulan-bulan sebelumnya; akun nominal mulai dari 0 tiap bulan
      const bawaSaldo = TIPE_RIIL.includes(dataAkun.tipe) || dataAkun.nama.toUpperCase().includes("KAS");
      let saldoPembuka = 0;

      jurnalSnap.forEach((doc) => {
        const trx = { id: doc.id, ...doc.data() };
        const terlibat = trx.akunDebit?.id === akunId || trx.akunKredit?.id === akunId;
        if (!terlibat) return;

        // Transaksi sebelum bulan terpilih menjadi saldo awal
        if (filterBulan && trx.tanggal && trx.tanggal < `${filterBulan}-01`) {
          if (bawaSaldo) {
            const n = Number(trx.nominal) || 0;
            const diDebit = trx.akunDebit?.id === akunId;
            saldoPembuka += diDebit === debitNormal ? n : -n;
          }
          return;
        }
        // Filter by selected month
        if (filterBulan && (!trx.tanggal || !trx.tanggal.startsWith(filterBulan))) {
          return;
        }
        riwayat.push(trx);
      });

      // Urutkan berdasarkan tanggal transaksi (lalu waktu input) agar saldo berjalan benar
      riwayat.sort((a, b) =>
        a.tanggal === b.tanggal
          ? (a.timestamp?.seconds || 0) - (b.timestamp?.seconds || 0)
          : a.tanggal < b.tanggal ? -1 : 1,
      );

      // 3. Kalkulasi Saldo Berjalan (Running Balance) dimulai dari saldo awal
      let currentSaldo = saldoPembuka;
      setSaldoAwal(saldoPembuka);

      const tabelMutasi = riwayat.map((trx) => {
        let debit = 0;
        let kredit = 0;
        const nominal = Number(trx.nominal) || 0;

        if (trx.akunDebit?.id === akunId) {
          debit = nominal;
          currentSaldo = debitNormal ? currentSaldo + debit : currentSaldo - debit;
        } else if (trx.akunKredit?.id === akunId) {
          kredit = nominal;
          currentSaldo = debitNormal ? currentSaldo - kredit : currentSaldo + kredit;
        }

        return { ...trx, nilaiDebit: debit, nilaiKredit: kredit, saldoBerjalan: currentSaldo };
      });

      // Balik urutan agar transaksi terbaru berada di paling atas tabel
      setMutasi(tabelMutasi.reverse());

    } catch (error) {
      console.error("Gagal memuat e-Statement:", error);
    } finally {
      setLoading(false);
    }
  }, [akunId, filterBulan]);

  useEffect(() => {
    fetchDetailAkun();
  }, [fetchDetailAkun]);

  const formatRupiah = (angka) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka);
  const formatTanggal = (tgl) => new Date(tgl).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  // Fungsi Cetak / Print dokumen
  const handlePrint = () => {
    window.print();
  };

  // Fungsi Ekspor ke CSV
  const handleExportCSV = () => {
    const dataEkspor = mutasi.map((item, index) => ({
      'No': mutasi.length - index,
      'Tanggal': item.tanggal,
      'Keterangan': item.keterangan,
      'Debit (Rp)': item.nilaiDebit,
      'Kredit (Rp)': item.nilaiKredit,
      'Saldo (Rp)': item.saldoBerjalan
    }));
    if (filterBulan && saldoAwal !== 0) {
      dataEkspor.push({ 'No': '', 'Tanggal': `${filterBulan}-01`, 'Keterangan': 'Saldo Awal', 'Debit (Rp)': '', 'Kredit (Rp)': '', 'Saldo (Rp)': saldoAwal });
    }
    exportToCSV(dataEkspor, `eStatement_${akunData?.nama}_${filterBulan || 'Semua'}_REP`);
  };

  if (loading) {
    return (
      <BentoGrid>
        <LoadingTile text="Memuat kartu akun..." />
      </BentoGrid>
    );
  }

  if (!akunData && !loading) {
    return (
      <Tile size="full">
        <EmptyState icon={FileText} title="Akun tidak ditemukan.">
          <Link href="/buku-besar" className="font-bold text-papua-primary underline">Kembali ke Buku Besar</Link>
        </EmptyState>
      </Tile>
    );
  }

  const totalDebit = mutasi.reduce((a, m) => a + (m.nilaiDebit || 0), 0);
  const totalKredit = mutasi.reduce((a, m) => a + (m.nilaiKredit || 0), 0);
  const saldoAkhir = mutasi.length ? mutasi[0].saldoBerjalan : saldoAwal;
  const labelBulan = filterBulan
    ? new Date(`${filterBulan}-01T00:00:00`).toLocaleDateString("id-ID", { month: "long", year: "numeric" })
    : "Seluruh Waktu";

  return (
    <div className="max-w-7xl mx-auto">
      <Link href="/buku-besar" className="print:hidden inline-flex items-center gap-1.5 text-sm font-bold text-papua-primary/70 mb-3">
        <ArrowLeft className="w-4 h-4" /> Buku Besar
      </Link>
      <PageHeader
        title={akunData.nama}
        subtitle={`e-Statement · ${akunData.tipe} · ${labelBulan}`}
        icon={FileText}
        actions={
          <>
            <input type="month" value={filterBulan} onChange={(e) => setFilterBulan(e.target.value)} className={`${selectKelas} shrink-0`} aria-label="Pilih bulan" />
            <ActionChip icon={Download} variant="green" onClick={handleExportCSV} disabled={mutasi.length === 0}>
              CSV
            </ActionChip>
            <ActionChip icon={Printer} variant="primary" onClick={handlePrint}>
              Cetak
            </ActionChip>
          </>
        }
      />

      <div className="hidden print:block text-center mb-6 border-b-2 border-black pb-3">
        <h1 className="text-xl font-bold uppercase">Yayasan Rumah Etnik Papua</h1>
        <h2 className="text-lg font-bold uppercase">E-Statement {akunData.nama}</h2>
        <p className="text-sm">Kelompok {akunData.tipe} · Periode {labelBulan}</p>
      </div>

      <BentoGrid>
        <StatTile label="Saldo Akhir" value={formatRupiah(saldoAkhir)} hint={labelBulan} tone="primary" size="md" icon={FileText} />
        <StatTile label="Saldo Awal" value={formatRupiah(saldoAwal)} hint="Dari bulan sebelumnya" tone="soft" size="xs" />
        <StatTile label="Jumlah Mutasi" value={`${mutasi.length}`} hint="transaksi" tone="accent" size="xs" />
        <StatTile label="Total Debit" value={formatRupiah(totalDebit)} tone="greenSoft" size="xs" />
        <StatTile label="Total Kredit" value={formatRupiah(totalKredit)} tone="redSoft" size="xs" />

        <Tile size="full" padded={false}>
          {mutasi.length === 0 && !(filterBulan && saldoAwal !== 0) ? (
            <EmptyState icon={FileText} title="Belum ada mutasi pada periode ini" />
          ) : (
            <ul className="divide-y divide-papua-primary/5">
              {mutasi.map((item, index) => (
                <li key={item.id} className="flex items-start gap-3 px-4 md:px-5 py-3">
                  <span className="text-[11px] font-bold text-papua-primary/35 w-6 pt-0.5">{mutasi.length - index}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold">{item.keterangan}</p>
                    <p className="text-xs text-papua-primary/55">{formatTanggal(item.tanggal)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-sm font-bold whitespace-nowrap ${item.nilaiDebit > 0 ? "text-papua-green" : "text-papua-red"}`}>
                      {item.nilaiDebit > 0 ? `D ${formatRupiah(item.nilaiDebit)}` : `K ${formatRupiah(item.nilaiKredit)}`}
                    </p>
                    <p className="text-xs text-papua-primary/55 whitespace-nowrap">Saldo {formatRupiah(item.saldoBerjalan)}</p>
                  </div>
                </li>
              ))}
              {filterBulan && saldoAwal !== 0 && (
                <li className="flex items-center justify-between gap-3 px-4 md:px-5 py-3 bg-papua-primary/5 italic">
                  <span className="text-sm text-papua-primary/70">Saldo awal (dibawa dari bulan sebelumnya)</span>
                  <span className="text-sm font-bold whitespace-nowrap">{formatRupiah(saldoAwal)}</span>
                </li>
              )}
            </ul>
          )}
        </Tile>
      </BentoGrid>
    </div>
  );
}
