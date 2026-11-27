'use client';
import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getDaftarTahun, NAMA_BULAN } from '@/lib/akuntansi';
import { BentoGrid, Tile, TileHeader, StatTile, PageHeader, ActionChip, LoadingTile, EmptyState, selectKelas } from '@/components/ui/Bento';
import { Store, TrendingUp, TrendingDown, DollarSign, RefreshCw, Activity } from 'lucide-react';

// Konfigurasi pemetaan akun berdasarkan unit usaha (Sesuai Excel REP)
const UNIT_CONFIG = {
  'cafe': { 
    nama: 'Yaswar Cafe', 
    akunPendapatan: ['Pendapatan Yaswar Cafe'], 
    akunBiaya: ['Biaya Cafe', 'Biaya Makan Karyawan'] 
  },
  'sovenir': { 
    nama: 'Toko Sovenir', 
    akunPendapatan: ['Pendapatan Toko Sovenir'], 
    akunBiaya: ['Biaya Toko', 'PERSEDIAAN TOKO'] 
  },
  'kostum': { 
    nama: 'Penyewaan Kostum', 
    akunPendapatan: ['Pendapatan Kostum Masuk'], 
    akunBiaya: ['Biaya Kostum'] 
  },
  'kios': { 
    nama: 'Kios REP', 
    akunPendapatan: ['Pendapatan Kios'], 
    akunBiaya: ['Biaya Kios'] 
  },
  'homestay': { 
    nama: 'Homestay REP', 
    // Catatan: Jika akun homestay belum ada di Excel, kita siapkan array kosong
    // Nantinya otomatis menyesuaikan jika akun ditambahkan ke database
    akunPendapatan: [], 
    akunBiaya: ['Biaya Listrik', 'Biaya Wifi'] 
  }
};

export default function UnitUsahaPage() {
  const { slug } = useParams();
  const config = UNIT_CONFIG[slug];

  const dateNow = new Date();
  const [filterBulan, setFilterBulan] = useState(dateNow.getMonth() + 1);
  const [filterTahun, setFilterTahun] = useState(dateNow.getFullYear());

  const [dataUnit, setDataUnit] = useState({
    pendapatan: [],
    biaya: [],
    totalPendapatan: 0,
    totalBiaya: 0,
    labaBersih: 0
  });
  const [transaksiUnit, setTransaksiUnit] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchUnitData = useCallback(async () => {
    if (!config) return; // Jika URL tidak valid, hentikan fungsi
    setLoading(true);

    try {
      // 1. Ambil Kerangka Semua Akun Khusus Unit Ini
      const akunSnapshot = await getDocs(collection(db, 'akun'));
      const mapAkunUnit = {};

      akunSnapshot.forEach((doc) => {
        const data = doc.data();
        if (config.akunPendapatan.includes(data.nama) || config.akunBiaya.includes(data.nama)) {
          mapAkunUnit[data.nama] = { id: doc.id, ...data, calculatedSaldo: 0 };
        }
      });

      // 2. Ambil Riwayat Jurnal khusus
      const qJurnal = query(collection(db, 'jurnal'), orderBy('timestamp', 'asc'));
      const jurnalSnapshot = await getDocs(qJurnal);
      const riwayatTransaksi = [];

      jurnalSnapshot.forEach((doc) => {
        const trx = { id: doc.id, ...doc.data() };
        
        if (trx.tanggal) {
          const trxDate = new Date(trx.tanggal);
          const trxBulan = trxDate.getMonth() + 1;
          const trxTahun = trxDate.getFullYear();

          if (filterBulan !== 0 && trxBulan !== filterBulan) return;
          if (filterTahun !== 0 && trxTahun !== filterTahun) return;
        }

        const nominal = Number(trx.nominal) || 0;
        let isTerkait = false;

        // Proses mutasi jika akun terkait dengan unit ini
        if (trx.akunDebit && mapAkunUnit[trx.akunDebit.nama]) {
           const namaAkun = trx.akunDebit.nama;
           // Normal balance Biaya bertambah di Debit
           if (config.akunBiaya.includes(namaAkun)) mapAkunUnit[namaAkun].calculatedSaldo += nominal;
           // Pendapatan berkurang di Debit
           if (config.akunPendapatan.includes(namaAkun)) mapAkunUnit[namaAkun].calculatedSaldo -= nominal;
           isTerkait = true;
        }

        if (trx.akunKredit && mapAkunUnit[trx.akunKredit.nama]) {
           const namaAkun = trx.akunKredit.nama;
           // Biaya berkurang di Kredit
           if (config.akunBiaya.includes(namaAkun)) mapAkunUnit[namaAkun].calculatedSaldo -= nominal;
           // Normal balance Pendapatan bertambah di Kredit
           if (config.akunPendapatan.includes(namaAkun)) mapAkunUnit[namaAkun].calculatedSaldo += nominal;
           isTerkait = true;
        }
        
        if (isTerkait) {
           riwayatTransaksi.unshift(trx); // Masukkan ke awal agar urutan descending (terbaru di atas)
        }
      });

      let tPendapatan = 0;
      let tBiaya = 0;
      const listPendapatan = [];
      const listBiaya = [];

      Object.values(mapAkunUnit).forEach(akun => {
        if (config.akunPendapatan.includes(akun.nama)) {
           listPendapatan.push(akun);
           tPendapatan += akun.calculatedSaldo;
        } else if (config.akunBiaya.includes(akun.nama)) {
           listBiaya.push(akun);
           tBiaya += akun.calculatedSaldo;
        }
      });

      setDataUnit({
        pendapatan: listPendapatan,
        biaya: listBiaya,
        totalPendapatan: tPendapatan,
        totalBiaya: tBiaya,
        labaBersih: tPendapatan - tBiaya
      });

      setTransaksiUnit(riwayatTransaksi);

    } catch (error) {
      console.error(`Gagal memuat data unit ${config.nama}:`, error);
    } finally {
      setLoading(false);
    }
  }, [config, filterBulan, filterTahun]);

  useEffect(() => {
    fetchUnitData();
  }, [fetchUnitData]);

  // Handle URL yang tidak valid
  if (!config) {
    return (
      <div className="flex flex-col items-center justify-center h-screen">
        <Store className="w-16 h-16 text-gray-300 mb-4" />
        <h1 className="text-2xl font-bold text-gray-800">Unit Usaha Tidak Ditemukan</h1>
        <p className="text-gray-500 mt-2">Pastikan URL rute sudah benar.</p>
      </div>
    );
  }

  const formatRupiah = (angka) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency', currency: 'IDR', minimumFractionDigits: 0
    }).format(angka);
  };

  const formatTanggal = (tanggalString) => {
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    return new Date(tanggalString).toLocaleDateString('id-ID', options);
  };

  const NADA_UNIT = { cafe: "accent", sovenir: "primary", kostum: "green", kios: "dark", homestay: "primary" };
  const marginUnit = dataUnit.totalPendapatan > 0 ? Math.round((dataUnit.labaBersih / dataUnit.totalPendapatan) * 100) : 0;
  const rincian = [
    ...dataUnit.pendapatan.map((a) => ({ ...a, jenis: "Pendapatan" })),
    ...dataUnit.biaya.map((a) => ({ ...a, jenis: "Biaya" })),
  ];

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title={config.nama}
        subtitle="Kinerja dan arus kas unit usaha"
        icon={Store}
        actions={
          <>
            <select value={filterBulan} onChange={(e) => setFilterBulan(Number(e.target.value))} className={`${selectKelas} shrink-0`} aria-label="Bulan">
              <option value={0}>Semua Bulan</option>
              {NAMA_BULAN.map((n, idx) => (
                <option key={n} value={idx + 1}>{n}</option>
              ))}
            </select>
            <select value={filterTahun} onChange={(e) => setFilterTahun(Number(e.target.value))} className={`${selectKelas} shrink-0`} aria-label="Tahun">
              <option value={0}>Semua Tahun</option>
              {getDaftarTahun(filterTahun).map((thn) => (
                <option key={thn} value={thn}>{thn}</option>
              ))}
            </select>
            <ActionChip icon={RefreshCw} onClick={fetchUnitData} disabled={loading}>
              Segarkan
            </ActionChip>
          </>
        }
      />

      <BentoGrid>
        {loading ? (
          <LoadingTile text="Memuat performa unit..." />
        ) : (
          <>
            <Tile size="md" rows={2} tone={dataUnit.labaBersih >= 0 ? NADA_UNIT[slug] || "primary" : "red"}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider opacity-80">Laba Bersih Unit</span>
                  <DollarSign className="w-6 h-6 opacity-80" />
                </div>
                <div>
                  <p className="text-3xl md:text-4xl font-extrabold tracking-tight break-words">{formatRupiah(dataUnit.labaBersih)}</p>
                  <p className="text-sm opacity-75 mt-1">Margin {marginUnit}% dari pendapatan unit</p>
                </div>
              </div>
            </Tile>
            <StatTile label="Pendapatan" value={formatRupiah(dataUnit.totalPendapatan)} tone="greenSoft" size="xs" icon={TrendingUp} />
            <StatTile label="Biaya" value={formatRupiah(dataUnit.totalBiaya)} tone="redSoft" size="xs" icon={TrendingDown} />
            <StatTile label="Transaksi" value={`${transaksiUnit.length}`} hint="pada periode ini" tone="soft" size="xs" icon={Activity} />
            <Tile size="xs" tone="soft">
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-75 mb-2">Rincian Akun</p>
              <ul className="space-y-1 text-xs">
                {rincian.length === 0 && <li className="opacity-60">Belum ada akun terkait.</li>}
                {rincian.map((a) => (
                  <li key={a.nama} className="flex justify-between gap-2">
                    <span className={`truncate ${a.jenis === "Pendapatan" ? "text-papua-green-dark" : "text-papua-red-dark"}`}>{a.nama}</span>
                    <span className="font-bold whitespace-nowrap">{formatRupiah(a.calculatedSaldo)}</span>
                  </li>
                ))}
              </ul>
            </Tile>

            <Tile size="full" padded={false}>
              <div className="p-4 md:p-5 pb-2">
                <TileHeader icon={Activity} title={`Aktivitas ${config.nama}`} subtitle={`${transaksiUnit.length} transaksi`} className="mb-0" />
              </div>
              {transaksiUnit.length === 0 ? (
                <EmptyState icon={Store} title="Belum ada transaksi untuk unit ini" />
              ) : (
                <ul className="divide-y divide-papua-primary/5">
                  {transaksiUnit.map((trx) => {
                    const masuk = config.akunPendapatan.includes(trx.akunKredit?.nama);
                    return (
                      <li key={trx.id} className="flex items-center gap-3 px-4 md:px-5 py-3">
                        <span className={`grid place-items-center w-10 h-10 rounded-2xl shrink-0 ${masuk ? "bg-papua-green/10 text-papua-green" : "bg-papua-red/10 text-papua-red"}`}>
                          {masuk ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate">{trx.keterangan}</p>
                          <p className="text-xs text-papua-primary/55 truncate">
                            {formatTanggal(trx.tanggal)} · {trx.akunDebit?.nama || "—"} / {trx.akunKredit?.nama || "—"}
                          </p>
                        </div>
                        <span className={`text-sm font-bold whitespace-nowrap ${masuk ? "text-papua-green" : "text-papua-red"}`}>
                          {masuk ? "+" : "−"}
                          {formatRupiah(trx.nominal)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Tile>
          </>
        )}
      </BentoGrid>
    </div>
  );
}
