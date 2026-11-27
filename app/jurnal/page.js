"use client";
import { useState, useEffect } from "react";
import {
  tambahJurnalDoubleEntry,
  hapusJurnalDoubleEntry,
  setSaldoAwalSingleEntry,
} from "@/lib/firestore";
import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  orderBy,
  limit,
} from "firebase/firestore";
import {
  Save,
  Database,
  Scale,
  Trash2,
  RefreshCw,
  Wallet,
  BookOpen,
  ArrowLeftRight,
  Zap,
  User,
} from "lucide-react";
import {
  KATEGORI_AKUN,
  buatIdAkun,
  efekMutasi,
  formatRupiah,
  formatTanggal,
  tanggalHariIni,
} from "@/lib/akuntansi";
import {
  BentoGrid,
  Tile,
  TileHeader,
  StatTile,
  PageHeader,
  ActionChip,
  Segmented,
  Field,
  EmptyState,
  StatusBanner,
  inputKelas,
} from "@/components/ui/Bento";

// Template transaksi yang paling sering dipakai (mengisi akun debit & kredit otomatis)
const TEMPLATE_TRANSAKSI = [
  { label: "Penjualan Yaswar Cafe", debit: "KAS", kredit: "Pendapatan Yaswar Cafe", ket: "Penjualan Yaswar Cafe" },
  { label: "Penjualan Toko Sovenir", debit: "KAS", kredit: "Pendapatan Toko Sovenir", ket: "Penjualan Toko Sovenir" },
  { label: "Sewa Kostum", debit: "KAS", kredit: "Pendapatan Kostum Masuk", ket: "Pendapatan sewa kostum" },
  { label: "Pendapatan Kios", debit: "KAS", kredit: "Pendapatan Kios", ket: "Penjualan Kios" },
  { label: "Jasa Fotografer", debit: "KAS", kredit: "Pendapatan Jasa Fotografer", ket: "Pendapatan jasa fotografer" },
  { label: "Belanja Cafe", debit: "Biaya Cafe", kredit: "KAS", ket: "Belanja kebutuhan Yaswar Cafe" },
  { label: "Bayar Listrik", debit: "Biaya Listrik", kredit: "KAS", ket: "Pembayaran listrik" },
  { label: "Bayar Wifi", debit: "Biaya Wifi", kredit: "KAS", ket: "Pembayaran wifi" },
  { label: "Transportasi", debit: "Biaya Transportasi", kredit: "KAS", ket: "Biaya transportasi" },
  { label: "Prive", debit: "PRIVE", kredit: "KAS", ket: "Pengambilan prive" },
  { label: "Catat Aset Tetap Awal", debit: "BANGUNAN", kredit: "Modal Pemilik", ket: "Pengakuan nilai aset tetap per saldo awal" },
  { label: "Beli Aset Tetap", debit: "PERALATAN & INVENTARIS", kredit: "KAS", ket: "Pembelian aset tetap" },
];

const TIPE_PER_AKUN = Object.fromEntries(
  KATEGORI_AKUN.flatMap((k) => k.akun.map((nama) => [nama, k.tipe])),
);

const LABEL_SUMBER = {
  panjar: { teks: "PANJAR", kelas: "bg-amber-100 text-amber-700" },
  gaji: { teks: "GAJI", kelas: "bg-emerald-100 text-emerald-700" },
  pos: { teks: "KASIR", kelas: "bg-sky-100 text-sky-700" },
};

export default function JurnalUmumPage() {
  const [activeTab, setActiveTab] = useState("transaksi");

  const [formData, setFormData] = useState({
    tanggal: tanggalHariIni(),
    keterangan: "",
    akunDebit: "",
    akunKredit: "",
    nominal: "",
  });

  const [formSaldoAwal, setFormSaldoAwal] = useState({
    tanggal: tanggalHariIni(),
    akunId: buatIdAkun("KAS"), // Default KAS
    jenis: "debit",
    nominal: "",
    keterangan: "Input Saldo Awal",
  });

  const [status, setStatus] = useState({
    type: "",
    message: "",
    loading: false,
  });
  const [riwayat, setRiwayat] = useState([]);
  const [loadingRiwayat, setLoadingRiwayat] = useState(true);

  const fetchRiwayat = async () => {
    setLoadingRiwayat(true);
    try {
      const q = query(
        collection(db, "jurnal"),
        orderBy("timestamp", "desc"),
        limit(15),
      );
      const querySnapshot = await getDocs(q);
      const data = [];
      querySnapshot.forEach((doc) => {
        data.push({ id: doc.id, ...doc.data() });
      });
      setRiwayat(data);
    } catch (error) {
      console.error("Gagal mengambil riwayat:", error);
    } finally {
      setLoadingRiwayat(false);
    }
  };

  useEffect(() => {
    fetchRiwayat();
    // Template bisa dibuka langsung dari halaman lain, mis. /jurnal?template=Catat%20Aset%20Tetap%20Awal
    try {
      const nama = new URLSearchParams(window.location.search).get("template");
      const tpl = TEMPLATE_TRANSAKSI.find((t) => t.label === nama);
      if (tpl) {
        setFormData((prev) => ({ ...prev, akunDebit: buatIdAkun(tpl.debit), akunKredit: buatIdAkun(tpl.kredit), keterangan: tpl.ket }));
      }
    } catch {}
  }, []);

  const handleTransaksiChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleTransaksiSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: "", message: "", loading: true });

    if (formData.akunDebit === formData.akunKredit) {
      setStatus({
        type: "error",
        message: "Akun Debit dan Kredit tidak boleh sama!",
        loading: false,
      });
      return;
    }
    if (!(Number(formData.nominal) > 0)) {
      setStatus({ type: "error", message: "Nominal harus lebih besar dari 0.", loading: false });
      return;
    }

    const res = await tambahJurnalDoubleEntry(
      formData.tanggal,
      formData.keterangan,
      formData.akunDebit,
      formData.akunKredit,
      Number(formData.nominal),
    );

    if (res.success) {
      setStatus({
        type: "success",
        message: "Transaksi Rutin berhasil dicatat!",
        loading: false,
      });
      setFormData({ ...formData, keterangan: "", nominal: "" });
      fetchRiwayat();
    } else {
      setStatus({ type: "error", message: res.message, loading: false });
    }
  };

  const terapkanTemplate = (tpl) => {
    setFormData((prev) => ({
      ...prev,
      akunDebit: buatIdAkun(tpl.debit),
      akunKredit: buatIdAkun(tpl.kredit),
      keterangan: prev.keterangan || tpl.ket,
    }));
    setStatus({ type: "", message: "", loading: false });
  };

  const tukarDebitKredit = () =>
    setFormData((prev) => ({ ...prev, akunDebit: prev.akunKredit, akunKredit: prev.akunDebit }));

  // Pratinjau efek transaksi terhadap saldo kedua akun (membantu pengguna non-akuntan)
  const namaDariId = (id) =>
    KATEGORI_AKUN.flatMap((k) => k.akun).find((n) => buatIdAkun(n) === id);
  const pratinjauEfek = (() => {
    const nominal = Number(formData.nominal) || 0;
    const dNama = namaDariId(formData.akunDebit);
    const kNama = namaDariId(formData.akunKredit);
    if (!dNama || !kNama || nominal <= 0 || dNama === kNama) return null;
    return [
      { nama: dNama, posisi: "Debit", efek: efekMutasi(TIPE_PER_AKUN[dNama], dNama, "debit", nominal) },
      { nama: kNama, posisi: "Kredit", efek: efekMutasi(TIPE_PER_AKUN[kNama], kNama, "kredit", nominal) },
    ];
  })();

  const handleSaldoAwalChange = (e) =>
    setFormSaldoAwal({ ...formSaldoAwal, [e.target.name]: e.target.value });

  const handleSaldoAwalSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: "", message: "", loading: true });

    const res = await setSaldoAwalSingleEntry(
      formSaldoAwal.tanggal,
      formSaldoAwal.keterangan,
      formSaldoAwal.akunId,
      formSaldoAwal.jenis,
      Number(formSaldoAwal.nominal),
    );

    if (res.success) {
      setStatus({
        type: "success",
        message: `Saldo awal berhasil dimasukkan ke posisi ${formSaldoAwal.jenis.toUpperCase()}.`,
        loading: false,
      });
      setFormSaldoAwal({ ...formSaldoAwal, nominal: "" });
      fetchRiwayat();
    } else {
      setStatus({ type: "error", message: res.message, loading: false });
    }
  };

  const handleDelete = async (id, keterangan) => {
    const trx = riwayat.find((r) => r.id === id);
    const catatanTautan =
      trx?.sumber === "gaji"
        ? "\n\nJurnal ini berasal dari posting gaji. Status posting pada Rekapan Gaji akan dilepas."
        : trx?.sumber === "panjar"
          ? "\n\nJurnal ini berasal dari Catatan Panjar. Data panjar tetap ada, hanya tautan jurnalnya yang dilepas."
          : "";
    const konfirmasi = window.confirm(
      `Apakah Anda yakin ingin membatalkan transaksi "${keterangan}"? Saldo akun akan dikembalikan.${catatanTautan}`,
    );
    if (!konfirmasi) return;

    setStatus({
      type: "info",
      message: "Memproses penghapusan...",
      loading: true,
    });

    const res = await hapusJurnalDoubleEntry(id);

    if (res.success) {
      setStatus({
        type: "success",
        message: "Transaksi dibatalkan dan saldo dikembalikan.",
        loading: false,
      });
      fetchRiwayat();
    } else {
      setStatus({ type: "error", message: res.message, loading: false });
    }
  };

  const handleSetupDatabase = async () => {
    const konfirmasi = window.confirm("Jalankan Setup Akun?");
    if (!konfirmasi) return;
    setStatus({
      type: "info",
      message: "Membangun ulang struktur akun...",
      loading: true,
    });
    try {
      for (const kategori of KATEGORI_AKUN) {
        for (const namaAkun of kategori.akun) {
          await setDoc(
            doc(db, "akun", buatIdAkun(namaAkun)),
            { nama: namaAkun, tipe: kategori.tipe, saldo: 0 },
            { merge: true },
          );
        }
      }
      setStatus({
        type: "success",
        message: "Berhasil! Struktur akun telah diperbarui.",
        loading: false,
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: "Gagal: " + error.message,
        loading: false,
      });
    }
  };


  const opsiAkun = KATEGORI_AKUN.map((kategori) => (
    <optgroup key={kategori.label || kategori.tipe} label={kategori.label || kategori.tipe}>
      {kategori.akun.map((nama) => (
        <option key={nama} value={buatIdAkun(nama)}>
          {nama}
        </option>
      ))}
    </optgroup>
  ));

  const hariIni = tanggalHariIni();
  const transaksiHariIni = riwayat.filter((r) => r.tanggal === hariIni);

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Jurnal Umum"
        subtitle="Catat transaksi harian dan saldo awal Yayasan REP"
        icon={BookOpen}
        actions={
          <>
            <ActionChip icon={RefreshCw} onClick={fetchRiwayat} disabled={loadingRiwayat}>
              Muat Ulang
            </ActionChip>
            <ActionChip icon={Database} onClick={handleSetupDatabase}>
              Setup Akun
            </ActionChip>
          </>
        }
      />

      <StatusBanner status={status} onClose={status.loading ? undefined : () => setStatus({ type: "", message: "", loading: false })} />

      <Segmented
        className="mb-4 w-full md:w-auto [&>button]:flex-1 md:[&>button]:flex-none"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: "transaksi", label: "Transaksi Rutin" },
          { value: "saldo_awal", label: "Input Saldo Awal" },
        ]}
      />

      <BentoGrid>
        {/* ===================== FORM TRANSAKSI RUTIN ===================== */}
        {activeTab === "transaksi" && (
          <Tile size="lg" rows={3}>
            <TileHeader icon={BookOpen} title="Transaksi Rutin" subtitle="Double-entry: satu akun debit, satu akun kredit" />

            <p className="text-[11px] font-bold uppercase tracking-wider text-papua-primary/60 mb-2 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-papua-accent-dark" /> Template Cepat
            </p>
            <div className="-mx-4 px-4 md:mx-0 md:px-0 flex gap-2 overflow-x-auto scrollbar-hide md:flex-wrap mb-5">
              {TEMPLATE_TRANSAKSI.map((tpl) => {
                const aktif =
                  formData.akunDebit === buatIdAkun(tpl.debit) && formData.akunKredit === buatIdAkun(tpl.kredit);
                return (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => terapkanTemplate(tpl)}
                    className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-bold border transition-colors ${aktif ? "bg-papua-primary text-white border-papua-primary" : "bg-[#F5EFE6] text-papua-primary border-papua-primary/10 hover:border-papua-primary/40"}`}
                  >
                    {tpl.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleTransaksiSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Tanggal" className="col-span-2 sm:col-span-1">
                  <input type="date" name="tanggal" required value={formData.tanggal} onChange={handleTransaksiChange} className={inputKelas} />
                </Field>
                <Field
                  label="Nominal (Rp)"
                  className="col-span-2 sm:col-span-1"
                  hint={Number(formData.nominal) > 0 ? formatRupiah(formData.nominal) : undefined}
                >
                  <input
                    type="number"
                    inputMode="numeric"
                    name="nominal"
                    min="1"
                    required
                    placeholder="150000"
                    value={formData.nominal}
                    onChange={handleTransaksiChange}
                    className={`${inputKelas} text-lg font-bold`}
                  />
                </Field>
                <Field label="Keterangan" className="col-span-2">
                  <input
                    type="text"
                    name="keterangan"
                    required
                    placeholder="Contoh: Pembelian bahan baku Yaswar Cafe"
                    value={formData.keterangan}
                    onChange={handleTransaksiChange}
                    className={inputKelas}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_1fr] items-end gap-2">
                <Field label="Akun Debit" className="col-span-1">
                  <select name="akunDebit" required value={formData.akunDebit} onChange={handleTransaksiChange} className={inputKelas}>
                    <option value="">Pilih akun debit</option>
                    {opsiAkun}
                  </select>
                </Field>
                <button
                  type="button"
                  onClick={tukarDebitKredit}
                  disabled={!formData.akunDebit && !formData.akunKredit}
                  className="mb-0.5 grid place-items-center w-12 h-12 rounded-2xl bg-[#F5EFE6] border border-papua-primary/10 text-papua-primary disabled:opacity-40 row-span-2 sm:row-span-1"
                  title="Tukar debit dan kredit"
                  aria-label="Tukar debit dan kredit"
                >
                  <ArrowLeftRight className="w-5 h-5 rotate-90 sm:rotate-0" />
                </button>
                <Field label="Akun Kredit" className="col-span-1">
                  <select name="akunKredit" required value={formData.akunKredit} onChange={handleTransaksiChange} className={inputKelas}>
                    <option value="">Pilih akun kredit</option>
                    {opsiAkun}
                  </select>
                </Field>
              </div>

              {pratinjauEfek && (
                <div className="rounded-2xl bg-papua-accent/15 border border-papua-accent/40 p-3.5 text-sm">
                  <p className="font-bold mb-2">Efek transaksi ini</p>
                  <ul className="space-y-1.5">
                    {pratinjauEfek.map((e) => (
                      <li key={e.posisi} className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                        <span className="text-papua-primary/80">
                          <b>{e.posisi}</b> · {e.nama}
                        </span>
                        <span className={`font-bold ${e.efek >= 0 ? "text-papua-green" : "text-papua-red"}`}>
                          {e.efek >= 0 ? "▲ bertambah" : "▼ berkurang"} {formatRupiah(Math.abs(e.efek))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="submit"
                disabled={status.loading}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-papua-primary hover:bg-papua-primary-light text-white py-3.5 text-base font-bold shadow-sm disabled:opacity-50"
              >
                <Save className="w-5 h-5" /> {status.loading ? "Memproses..." : "Simpan Transaksi"}
              </button>
            </form>
          </Tile>
        )}

        {/* ===================== FORM SALDO AWAL ===================== */}
        {activeTab === "saldo_awal" && (
          <Tile size="lg" rows={3}>
            <TileHeader icon={Wallet} title="Saldo Awal (Single-Entry)" subtitle="Nominal langsung masuk ke satu akun" />
            <p className="text-sm text-papua-primary/70 mb-4">
              Di Neraca Saldo dan Laporan Keuangan, selisihnya otomatis diseimbangkan oleh akun &quot;Ekuitas Saldo Awal&quot;.
            </p>
            <form onSubmit={handleSaldoAwalSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Tanggal" className="col-span-2 sm:col-span-1">
                  <input type="date" name="tanggal" required value={formSaldoAwal.tanggal} onChange={handleSaldoAwalChange} className={inputKelas} />
                </Field>
                <Field label="Akun" className="col-span-2 sm:col-span-1">
                  <select name="akunId" required value={formSaldoAwal.akunId} onChange={handleSaldoAwalChange} className={inputKelas}>
                    {opsiAkun}
                  </select>
                </Field>
                <div className="col-span-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-papua-primary/70">Posisi Saldo</span>
                  <div className="grid grid-cols-2 gap-2 mt-1.5">
                    {["debit", "kredit"].map((j) => (
                      <label
                        key={j}
                        className={`flex items-center justify-center py-3 rounded-2xl border cursor-pointer font-bold text-sm transition-colors ${formSaldoAwal.jenis === j ? "bg-papua-primary text-white border-papua-primary" : "bg-white border-papua-primary/15 text-papua-primary/70"}`}
                      >
                        <input type="radio" name="jenis" value={j} checked={formSaldoAwal.jenis === j} onChange={handleSaldoAwalChange} className="hidden" />
                        {j.toUpperCase()}
                      </label>
                    ))}
                  </div>
                </div>
                <Field
                  label="Nominal (Rp)"
                  className="col-span-2 sm:col-span-1"
                  hint={Number(formSaldoAwal.nominal) > 0 ? formatRupiah(formSaldoAwal.nominal) : undefined}
                >
                  <input
                    type="number"
                    inputMode="numeric"
                    name="nominal"
                    min="1"
                    required
                    placeholder="5000000"
                    value={formSaldoAwal.nominal}
                    onChange={handleSaldoAwalChange}
                    className={`${inputKelas} text-lg font-bold`}
                  />
                </Field>
                <Field label="Keterangan" className="col-span-2 sm:col-span-1">
                  <input type="text" name="keterangan" required value={formSaldoAwal.keterangan} onChange={handleSaldoAwalChange} className={inputKelas} />
                </Field>
              </div>
              <button
                type="submit"
                disabled={status.loading}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-papua-primary hover:bg-papua-primary-light text-white py-3.5 text-base font-bold shadow-sm disabled:opacity-50"
              >
                <Save className="w-5 h-5" /> {status.loading ? "Memproses..." : "Simpan Saldo Awal"}
              </button>
            </form>
          </Tile>
        )}

        {/* ===================== UBIN SAMPING ===================== */}
        <StatTile
          label="Transaksi Hari Ini"
          value={`${transaksiHariIni.length} entri`}
          hint={formatRupiah(transaksiHariIni.reduce((a, b) => a + (Number(b.nominal) || 0), 0))}
          icon={BookOpen}
          tone="primary"
          size="xs"
          loading={loadingRiwayat}
          className="lg:col-span-2 2xl:col-span-1"
        />
        <StatTile
          label="Riwayat Dimuat"
          value={`${riwayat.length}`}
          hint="15 transaksi terakhir"
          icon={RefreshCw}
          tone="accent"
          size="xs"
          loading={loadingRiwayat}
          className="lg:col-span-2 2xl:col-span-1"
        />
        <Tile size="side" tone="soft">
          <TileHeader icon={Scale} title="Panduan Debit / Kredit" />
          <ul className="space-y-2 text-sm">
            <li className="flex gap-2"><span className="font-bold text-papua-green shrink-0">Uang masuk</span><span className="text-papua-primary/70">Debit KAS, Kredit Pendapatan</span></li>
            <li className="flex gap-2"><span className="font-bold text-papua-red shrink-0">Uang keluar</span><span className="text-papua-primary/70">Debit Biaya, Kredit KAS</span></li>
            <li className="flex gap-2"><span className="font-bold shrink-0">Pinjaman</span><span className="text-papua-primary/70">Debit KAS, Kredit Hutang</span></li>
            <li className="flex gap-2"><span className="font-bold shrink-0">Bayar hutang</span><span className="text-papua-primary/70">Debit Hutang, Kredit KAS</span></li>
          </ul>
        </Tile>

        {/* ===================== RIWAYAT ===================== */}
        <Tile size="full" padded={false}>
          <div className="p-4 md:p-5 pb-2">
            <TileHeader icon={RefreshCw} title="Riwayat Jurnal Terakhir" subtitle="Ketuk ikon tempat sampah untuk membatalkan" className="mb-0" />
          </div>
          {loadingRiwayat ? (
            <div className="flex justify-center p-10">
              <RefreshCw className="w-6 h-6 text-papua-accent animate-spin" />
            </div>
          ) : riwayat.length === 0 ? (
            <EmptyState icon={BookOpen} title="Belum ada riwayat transaksi" />
          ) : (
            <ul className="divide-y divide-papua-primary/5">
              {riwayat.map((trx) => (
                <li key={trx.id} className="flex items-start gap-3 px-4 md:px-5 py-3.5">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-semibold">{trx.keterangan}</p>
                      {trx.isSingleEntry && (
                        <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded-full">SALDO AWAL</span>
                      )}
                      {LABEL_SUMBER[trx.sumber] && (
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${LABEL_SUMBER[trx.sumber].kelas}`}>
                          {LABEL_SUMBER[trx.sumber].teks}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-papua-primary/55 mt-0.5">{formatTanggal(trx.tanggal)}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                      {trx.akunDebit && <span className="px-2 py-0.5 rounded-full bg-papua-green/10 text-papua-green-dark">D · {trx.akunDebit.nama}</span>}
                      {trx.akunKredit && <span className="px-2 py-0.5 rounded-full bg-papua-red/10 text-papua-red-dark">K · {trx.akunKredit.nama}</span>}
                    </div>
                    {trx.dibuatOleh && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-papua-primary/40">
                        <User className="w-3 h-3" /> {trx.dibuatOleh}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="text-sm font-bold whitespace-nowrap">{formatRupiah(trx.nominal)}</span>
                    <button
                      onClick={() => handleDelete(trx.id, trx.keterangan)}
                      disabled={status.loading}
                      className="grid place-items-center w-9 h-9 rounded-xl text-papua-primary/40 hover:text-papua-red hover:bg-papua-red/10 disabled:opacity-50"
                      aria-label={`Batalkan transaksi ${trx.keterangan}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Tile>
      </BentoGrid>
    </div>
  );
}
