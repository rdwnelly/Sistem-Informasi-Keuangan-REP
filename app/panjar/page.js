"use client";
import { useState, useEffect, useCallback } from "react";
import {
  collection,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { tambahJurnalDoubleEntry, hapusJurnalDoubleEntry } from "@/lib/firestore";
import { tanggalHariIni, getDaftarTahun, NAMA_BULAN } from "@/lib/akuntansi";
import { BentoGrid, Tile, TileHeader, StatTile, PageHeader, ActionChip, Field, EmptyState, StatusBanner, inputKelas, selectKelas } from "@/components/ui/Bento";
import {
  BookCheck,
  WalletCards,
  Plus,
  AlertCircle,
  RefreshCw,
  Trash2,
  Calendar,
} from "lucide-react";

export default function PanjarPage() {
  const [karyawanList, setKaryawanList] = useState([]);
  const [panjarList, setPanjarList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({ type: "", message: "" });

  // State Filter Waktu (Default: Bulan Berjalan)
  const [bulan, setBulan] = useState(new Date().getMonth() + 1);
  const [tahun, setTahun] = useState(new Date().getFullYear());

  const [formData, setFormData] = useState({
    karyawanId: "",
    tanggal: tanggalHariIni(),
    nominal: "",
  });

  // Catat panjar sebagai kas keluar di Jurnal Umum (Debit Biaya Gaji Karyawan, Kredit KAS).
  // Pilihan diingat per perangkat.
  const [catatKeJurnal, setCatatKeJurnal] = useState(true);
  useEffect(() => {
    try {
      const simpan = localStorage.getItem("panjar_catat_jurnal");
      if (simpan !== null) setCatatKeJurnal(simpan === "1");
    } catch {}
  }, []);
  const ubahCatatKeJurnal = (val) => {
    setCatatKeJurnal(val);
    try {
      localStorage.setItem("panjar_catat_jurnal", val ? "1" : "0");
    } catch {}
  };

  // Status rekap gaji per karyawan pada bulan terpilih: { [idKaryawan]: { tersimpan, diposting } }
  const [statusGaji, setStatusGaji] = useState({});

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Ambil Karyawan Aktif untuk Dropdown
      const qKaryawan = query(
        collection(db, "karyawan"),
        where("statusAktif", "==", true),
      );
      const snapKaryawan = await getDocs(qKaryawan);
      const dataKaryawan = [];
      snapKaryawan.forEach((doc) =>
        dataKaryawan.push({ id: doc.id, ...doc.data() }),
      );
      dataKaryawan.sort((a, b) => a.nama.localeCompare(b.nama));
      setKaryawanList(dataKaryawan);

      // 2. Ambil Data Panjar
      const qPanjar = query(
        collection(db, "panjar"),
        orderBy("tanggal", "desc"),
      );
      const snapPanjar = await getDocs(qPanjar);
      const dataPanjar = [];
      snapPanjar.forEach((doc) => {
        const trx = { id: doc.id, ...doc.data() };
        // Filter di sisi klien berdasarkan bulan & tahun
        const trxDate = new Date(trx.tanggal);
        if (
          trxDate.getMonth() + 1 === bulan &&
          trxDate.getFullYear() === tahun
        ) {
          dataPanjar.push(trx);
        }
      });
      setPanjarList(dataPanjar);

      // 3. Status rekap gaji bulan ini (untuk menentukan status pemotongan panjar)
      const snapGaji = await getDocs(
        query(
          collection(db, "gaji_bulanan"),
          where("periodeBulan", "==", bulan),
          where("periodeTahun", "==", tahun),
        ),
      );
      const peta = {};
      snapGaji.forEach((d) => {
        const g = d.data();
        peta[g.idKaryawan] = { tersimpan: !!g.isSaved, diposting: !!g.jurnalGajiId };
      });
      setStatusGaji(peta);
    } catch (error) {
      console.error("Error fetching data:", error);
      setStatus({ type: "error", message: "Gagal memuat data dari database." });
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleInputChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.karyawanId) {
      setStatus({ type: "error", message: "Silakan pilih nama karyawan." });
      return;
    }

    setStatus({ type: "info", message: "Menyimpan panjar..." });
    const karyawanTerpilih = karyawanList.find(
      (k) => k.id === formData.karyawanId,
    );

    const nominal = Number(formData.nominal);
    if (!(nominal > 0)) {
      setStatus({ type: "error", message: "Nominal panjar harus lebih besar dari 0." });
      return;
    }
    const dataPanjar = {
      karyawanId: karyawanTerpilih.id,
      namaKaryawan: karyawanTerpilih.nama,
      tanggal: formData.tanggal,
      nominal,
      isLunas: false, // Menandakan belum dipotong dari gaji
      timestamp: serverTimestamp(),
    };

    try {
      if (catatKeJurnal) {
        // Panjar + jurnal kas keluar disimpan dalam satu transaksi atomik
        const panjarRef = doc(collection(db, "panjar"));
        const res = await tambahJurnalDoubleEntry(
          formData.tanggal,
          `Panjar (kasbon) ${karyawanTerpilih.nama}`,
          "biaya_gaji_karyawan",
          "kas",
          nominal,
          {
            sumber: "panjar",
            sumberRef: { koleksi: "panjar", id: panjarRef.id, field: "jurnalId" },
            sumberData: dataPanjar,
          },
        );
        if (!res.success) throw new Error(res.message);
      } else {
        await addDoc(collection(db, "panjar"), dataPanjar);
      }

      setStatus({
        type: "success",
        message: catatKeJurnal
          ? "Panjar dicatat dan kas keluar sudah masuk Jurnal Umum."
          : "Panjar berhasil dicatat!",
      });
      setFormData({ ...formData, nominal: "" });
      fetchData();
    } catch (error) {
      setStatus({ type: "error", message: `Gagal mencatat panjar. ${error.message || ""}` });
    }
    setTimeout(() => setStatus({ type: "", message: "" }), 3000);
  };

  const handleDelete = async (panjar) => {
    const pesanJurnal = panjar.jurnalId
      ? "\nJurnal kas keluar yang terkait juga akan dibatalkan dan saldo dikembalikan."
      : "";
    if (!window.confirm(`Hapus catatan panjar untuk ${panjar.namaKaryawan}?${pesanJurnal}`)) return;
    try {
      if (panjar.jurnalId) {
        const res = await hapusJurnalDoubleEntry(panjar.jurnalId, { hapusSumber: true });
        if (!res.success) {
          // Jurnal sudah tidak ada: hapus catatan panjarnya saja
          if (res.message.includes("tidak ditemukan")) await deleteDoc(doc(db, "panjar", panjar.id));
          else throw new Error(res.message);
        }
      } else {
        await deleteDoc(doc(db, "panjar", panjar.id));
      }
      fetchData();
    } catch (error) {
      alert(`Gagal menghapus catatan panjar. ${error.message || ""}`);
    }
  };

  const formatRupiah = (angka) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(angka);
  const formatTanggal = (tgl) =>
    new Date(tgl).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

  const totalPanjar = panjarList.reduce((a, p) => a + (Number(p.nominal) || 0), 0);
  const jumlahKaryawanPanjar = new Set(panjarList.map((p) => p.karyawanId)).size;
  const labelStatus = (panjar) => {
    const g = statusGaji[panjar.karyawanId];
    if (g?.diposting) return { teks: "Lunas", kelas: "bg-papua-green/15 text-papua-green-dark" };
    if (g?.tersimpan) return { teks: "Dipotong di gaji", kelas: "bg-sky-100 text-sky-700" };
    return { teks: "Menunggu gajian", kelas: "bg-amber-100 text-amber-700" };
  };

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Catatan Panjar"
        subtitle="Uang muka (kasbon) karyawan sebelum gajian"
        icon={WalletCards}
        actions={
          <>
            <select value={bulan} onChange={(e) => setBulan(Number(e.target.value))} className={`${selectKelas} shrink-0`} aria-label="Bulan">
              {NAMA_BULAN.map((nama, idx) => (
                <option key={nama} value={idx + 1}>{nama}</option>
              ))}
            </select>
            <select value={tahun} onChange={(e) => setTahun(Number(e.target.value))} className={`${selectKelas} shrink-0`} aria-label="Tahun">
              {getDaftarTahun(tahun).map((thn) => (
                <option key={thn} value={thn}>{thn}</option>
              ))}
            </select>
            <ActionChip icon={RefreshCw} onClick={fetchData} disabled={loading}>
              Muat Ulang
            </ActionChip>
          </>
        }
      />

      <StatusBanner status={status} />

      <BentoGrid>
        {/* FORM */}
        <Tile size="md" rows={2}>
          <TileHeader icon={Plus} title="Catat Panjar Baru" subtitle="Otomatis dipotong di gaji bulan yang sama" />
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <Field label="Karyawan">
              <select name="karyawanId" required value={formData.karyawanId} onChange={handleInputChange} className={inputKelas}>
                <option value="">Pilih karyawan</option>
                {karyawanList.map((k) => (
                  <option key={k.id} value={k.id}>{k.nama}</option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tanggal">
                <input type="date" name="tanggal" required value={formData.tanggal} onChange={handleInputChange} className={inputKelas} />
              </Field>
              <Field label="Nominal (Rp)" hint={Number(formData.nominal) > 0 ? formatRupiah(Number(formData.nominal)) : undefined}>
                <input
                  type="number"
                  inputMode="numeric"
                  name="nominal"
                  required
                  min="1"
                  placeholder="100000"
                  value={formData.nominal}
                  onChange={handleInputChange}
                  className={`${inputKelas} font-bold`}
                />
              </Field>
            </div>
            <label className="flex items-start gap-3 p-3 rounded-2xl border border-papua-primary/10 bg-[#F5EFE6] cursor-pointer">
              <input
                type="checkbox"
                checked={catatKeJurnal}
                onChange={(e) => ubahCatatKeJurnal(e.target.checked)}
                className="mt-0.5 w-5 h-5 accent-papua-primary shrink-0"
              />
              <span className="text-xs text-papua-primary/75 leading-relaxed">
                <span className="font-bold text-papua-primary block">Catat kas keluar di Jurnal Umum</span>
                Debit <b>Biaya Gaji Karyawan</b> / Kredit <b>KAS</b>. Matikan bila sudah dijurnal manual.
              </span>
            </label>
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-papua-primary hover:bg-papua-primary-light text-white py-3.5 text-base font-bold"
            >
              <Plus className="w-5 h-5" /> Simpan Panjar
            </button>
          </form>
        </Tile>

        <StatTile
          label="Total Panjar"
          value={formatRupiah(totalPanjar)}
          hint={`${NAMA_BULAN[bulan - 1]} ${tahun}`}
          tone="accent"
          size="xs"
          icon={WalletCards}
          loading={loading}
          className="lg:col-span-2 2xl:col-span-3"
        />
        <StatTile label="Jumlah Catatan" value={`${panjarList.length}`} hint="transaksi panjar" tone="primary" size="xs" loading={loading} />
        <StatTile label="Karyawan" value={`${jumlahKaryawanPanjar}`} hint="mengambil panjar" tone="soft" size="xs" loading={loading} />
        <Tile size="xs" tone="soft" className="2xl:col-span-1 lg:col-span-2">
          <p className="text-[11px] font-bold uppercase tracking-wider opacity-75 mb-2">Status</p>
          <ul className="space-y-1 text-xs">
            <li><span className="font-bold text-amber-700">Menunggu gajian</span> · belum direkap</li>
            <li><span className="font-bold text-sky-700">Dipotong di gaji</span> · rekap tersimpan</li>
            <li><span className="font-bold text-papua-green-dark">Lunas</span> · gaji diposting</li>
          </ul>
        </Tile>

        {/* RIWAYAT */}
        <Tile size="full" padded={false}>
          <div className="p-4 md:p-5 pb-2">
            <TileHeader icon={Calendar} title="Riwayat Panjar" subtitle={`${NAMA_BULAN[bulan - 1]} ${tahun}`} className="mb-0" />
          </div>
          {loading ? (
            <div className="flex justify-center p-10">
              <RefreshCw className="w-6 h-6 text-papua-accent animate-spin" />
            </div>
          ) : panjarList.length === 0 ? (
            <EmptyState icon={WalletCards} title="Tidak ada panjar pada bulan ini" />
          ) : (
            <ul className="divide-y divide-papua-primary/5">
              {panjarList.map((panjar) => {
                const st = labelStatus(panjar);
                const terkunci = !!statusGaji[panjar.karyawanId]?.diposting;
                return (
                  <li key={panjar.id} className="flex items-center gap-3 px-4 md:px-5 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold truncate">{panjar.namaKaryawan}</p>
                      <p className="text-xs text-papua-primary/55">{formatTanggal(panjar.tanggal)}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${st.kelas}`}>{st.teks}</span>
                        {panjar.jurnalId && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-papua-primary/5 text-papua-primary/60 inline-flex items-center gap-1">
                            <BookCheck className="w-3 h-3" /> Terjurnal
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-sm font-bold whitespace-nowrap">{formatRupiah(panjar.nominal)}</span>
                    <button
                      onClick={() => handleDelete(panjar)}
                      disabled={terkunci}
                      className="grid place-items-center w-9 h-9 rounded-xl text-papua-primary/40 hover:text-papua-red hover:bg-papua-red/10 disabled:opacity-30"
                      title={terkunci ? "Tidak dapat dihapus karena gaji bulan ini sudah diposting" : "Hapus panjar"}
                      aria-label={`Hapus panjar ${panjar.namaKaryawan}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
