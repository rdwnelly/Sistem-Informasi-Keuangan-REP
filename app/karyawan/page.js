"use client";
import { useState, useEffect, useCallback } from "react";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { BentoGrid, Tile, TileHeader, StatTile, PageHeader, ActionChip, EmptyState, StatusBanner } from "@/components/ui/Bento";
import {
  Users,
  Plus,
  Edit2,
  UserCheck,
  UserX,
  AlertCircle,
  RefreshCw,
  X,
  Eye,
  User,
  Briefcase,
  Phone,
  CreditCard,
  Calendar,
  MapPin,
  Save,
  UserPlus
} from "lucide-react";

export default function KaryawanPage() {
  const [karyawanList, setKaryawanList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({ type: "", message: "" });

  // State untuk Modal Form
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState({
    nama: "",
    jabatan: "Karyawan",
    gajiPokok: 2100000,
    noHp: "",
    rekeningBank: "",
    tanggalLahir: "",
    alamat: "",
  });

  const [isModalDetailOpen, setIsModalDetailOpen] = useState(false);
  const [selectedKaryawan, setSelectedKaryawan] = useState(null);

  const fetchKaryawan = useCallback(async () => {
    setLoading(true);
    try {
      const querySnapshot = await getDocs(collection(db, "karyawan"));
      const data = [];
      querySnapshot.forEach((doc) => {
        data.push({ id: doc.id, ...doc.data() });
      });
      // Urutkan alfabetis
      data.sort((a, b) => a.nama.localeCompare(b.nama));
      setKaryawanList(data);
    } catch (error) {
      console.error("Error fetching karyawan:", error);
      setStatus({ type: "error", message: "Gagal memuat data karyawan." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKaryawan();
  }, [fetchKaryawan]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "gajiPokok" ? Number(value) : (name === "nama" ? value.toUpperCase() : value),
    }));
  };

  const openModalAdd = () => {
    setFormData({ nama: "", jabatan: "Karyawan", gajiPokok: 2100000, noHp: "", rekeningBank: "", tanggalLahir: "", alamat: "" });
    setIsEditing(false);
    setIsModalOpen(true);
  };

  const openModalEdit = (karyawan) => {
    setFormData({
      nama: karyawan.nama,
      jabatan: karyawan.jabatan,
      gajiPokok: karyawan.gajiPokok,
      noHp: karyawan.noHp || "",
      rekeningBank: karyawan.rekeningBank || "",
      tanggalLahir: karyawan.tanggalLahir || "",
      alamat: karyawan.alamat || "",
    });
    setEditId(karyawan.id);
    setIsEditing(true);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: "info", message: "Memproses data..." });

    try {
      if (isEditing) {
        const ref = doc(db, "karyawan", editId);
        await updateDoc(ref, {
          nama: formData.nama,
          jabatan: formData.jabatan,
          gajiPokok: formData.gajiPokok,
          noHp: formData.noHp,
          rekeningBank: formData.rekeningBank,
          tanggalLahir: formData.tanggalLahir,
          alamat: formData.alamat,
          updatedAt: serverTimestamp(),
        });
        setStatus({
          type: "success",
          message: "Data karyawan berhasil diperbarui!",
        });
      } else {
        await addDoc(collection(db, "karyawan"), {
          nama: formData.nama,
          jabatan: formData.jabatan,
          gajiPokok: formData.gajiPokok,
          noHp: formData.noHp,
          rekeningBank: formData.rekeningBank,
          tanggalLahir: formData.tanggalLahir,
          alamat: formData.alamat,
          statusAktif: true,
          createdAt: serverTimestamp(),
        });
        setStatus({
          type: "success",
          message: "Karyawan baru berhasil ditambahkan!",
        });
      }
      setIsModalOpen(false);
      fetchKaryawan();
    } catch (error) {
      setStatus({ type: "error", message: "Terjadi kesalahan sistem." });
    }
    setTimeout(() => setStatus({ type: "", message: "" }), 3000);
  };

  const toggleStatus = async (id, currentStatus, nama) => {
    const confirmMsg = currentStatus
      ? `Nonaktifkan ${nama}? (Tidak akan muncul di rekapan gaji bulan depan)`
      : `Aktifkan kembali ${nama}?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await updateDoc(doc(db, "karyawan", id), { statusAktif: !currentStatus });
      fetchKaryawan();
    } catch (error) {
      alert("Gagal mengubah status karyawan.");
    }
  };

  const formatRupiah = (angka) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(angka);

  const openModalDetail = (karyawan) => {
    setSelectedKaryawan(karyawan);
    setIsModalDetailOpen(true);
  };

  const karyawanAktif = karyawanList.filter((k) => k.statusAktif);
  const karyawanNonaktif = karyawanList.filter((k) => !k.statusAktif);

  const totalGajiPokok = karyawanAktif.reduce((a, k) => a + (Number(k.gajiPokok) || 0), 0);
  const tanpaNomor = karyawanAktif.filter((k) => !k.noHp).length;
  const inisial = (nama = "") =>
    nama
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((x) => x[0])
      .join("");

  const kartuKaryawan = (karyawan, aktif) => (
    <li key={karyawan.id} className="flex items-center gap-3 px-4 md:px-5 py-3">
      <button
        type="button"
        onClick={() => openModalDetail(karyawan)}
        className={`grid place-items-center w-11 h-11 rounded-2xl shrink-0 text-sm font-black ${aktif ? "bg-papua-accent text-papua-primary-dark" : "bg-papua-primary/10 text-papua-primary/50"}`}
        aria-label={`Detail ${karyawan.nama}`}
      >
        {inisial(karyawan.nama)}
      </button>
      <button type="button" onClick={() => openModalDetail(karyawan)} className="flex-1 min-w-0 text-left">
        <p className={`text-sm font-bold truncate ${aktif ? "" : "text-papua-primary/50"}`}>{karyawan.nama}</p>
        <p className="text-xs text-papua-primary/55 truncate">
          {karyawan.jabatan} · {formatRupiah(karyawan.gajiPokok)}
        </p>
        {aktif && !karyawan.noHp && <p className="text-[11px] font-semibold text-amber-600">Nomor WA belum diisi</p>}
      </button>
      <div className="flex gap-1.5 shrink-0">
        {aktif && (
          <button
            onClick={() => openModalEdit(karyawan)}
            className="grid place-items-center w-9 h-9 rounded-xl border border-papua-primary/10 text-papua-primary/60 hover:bg-papua-accent/15"
            aria-label={`Edit ${karyawan.nama}`}
          >
            <Edit2 className="w-4 h-4" />
          </button>
        )}
        <button
          onClick={() => toggleStatus(karyawan.id, karyawan.statusAktif, karyawan.nama)}
          className={`grid place-items-center w-9 h-9 rounded-xl border ${aktif ? "border-papua-primary/10 text-papua-primary/60 hover:text-papua-red hover:bg-papua-red/10" : "border-papua-green/30 text-papua-green hover:bg-papua-green/10"}`}
          aria-label={aktif ? `Nonaktifkan ${karyawan.nama}` : `Aktifkan ${karyawan.nama}`}
        >
          {aktif ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
        </button>
      </div>
    </li>
  );

  return (
    <div className="max-w-7xl mx-auto relative">
      <PageHeader
        title="Data Karyawan"
        subtitle="Buku induk profil dan gaji pokok karyawan"
        icon={UserCheck}
        actions={
          <ActionChip icon={Plus} variant="primary" onClick={openModalAdd}>
            Tambah Karyawan
          </ActionChip>
        }
      />

      <StatusBanner status={status} />

      <BentoGrid>
        <StatTile label="Karyawan Aktif" value={`${karyawanAktif.length}`} hint="masuk rekap gaji" tone="primary" size="xs" icon={UserCheck} loading={loading} />
        <StatTile label="Nonaktif" value={`${karyawanNonaktif.length}`} hint="tidak digaji" tone="soft" size="xs" icon={UserX} loading={loading} />
        <StatTile label="Total Gaji Pokok" value={formatRupiah(totalGajiPokok)} hint="per bulan, karyawan aktif" tone="accent" size="md" loading={loading} />
        <Tile size="side" tone={tanpaNomor ? "accentSoft" : "greenSoft"}>
          <p className="text-[11px] font-bold uppercase tracking-wider opacity-75">Kesiapan Kirim Slip WA</p>
          <p className="text-lg font-extrabold mt-2">
            {loading ? "…" : tanpaNomor ? `${tanpaNomor} belum ada nomor WA` : "Semua nomor WA lengkap"}
          </p>
          <p className="text-xs opacity-70 mt-1">Nomor dipakai saat mengirim slip gaji ke WhatsApp.</p>
        </Tile>

        <Tile size="full" padded={false}>
          <div className="p-4 md:p-5 pb-2">
            <TileHeader icon={UserCheck} title="Karyawan Aktif" subtitle="Ketuk nama untuk melihat detail" className="mb-0" />
          </div>
          {loading ? (
            <div className="flex justify-center p-10">
              <RefreshCw className="w-6 h-6 text-papua-accent animate-spin" />
            </div>
          ) : karyawanAktif.length === 0 ? (
            <EmptyState icon={UserCheck} title="Belum ada karyawan aktif">Tekan &quot;Tambah Karyawan&quot; untuk mulai.</EmptyState>
          ) : (
            <ul className="divide-y divide-papua-primary/5 md:grid md:grid-cols-2 md:divide-y-0 md:gap-x-4">
              {karyawanAktif.map((k) => kartuKaryawan(k, true))}
            </ul>
          )}
        </Tile>

        {karyawanNonaktif.length > 0 && (
          <Tile size="full" padded={false} tone="soft">
            <div className="p-4 md:p-5 pb-2">
              <TileHeader icon={UserX} title="Karyawan Nonaktif" subtitle="Tidak masuk rekapan gaji bulanan" className="mb-0" />
            </div>
            <ul className="divide-y divide-papua-primary/5 md:grid md:grid-cols-2 md:divide-y-0 md:gap-x-4">
              {karyawanNonaktif.map((k) => kartuKaryawan(k, false))}
            </ul>
          </Tile>
        )}
      </BentoGrid>

      {isModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setIsModalOpen(false)}
          />
          <div className="relative bg-white rounded-t-3xl sm:rounded-2xl w-full pb-[env(safe-area-inset-bottom)] sm:pb-0 max-w-xl shadow-2xl z-10 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-gradient-to-r from-papua-primary to-gray-900 px-6 py-4 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/20 rounded-lg shadow-inner">
                  {isEditing ? <Edit2 className="w-5 h-5 text-white" /> : <UserPlus className="w-5 h-5 text-white" />}
                </div>
                <h2 className="text-lg font-bold text-white tracking-wide">
                  {isEditing ? "Edit Data Karyawan" : "Tambah Karyawan Baru"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-white/70 hover:text-white hover:bg-white/20 p-2 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                  <input
                    type="text"
                    name="nama"
                    required
                    value={formData.nama}
                    onChange={handleInputChange}
                    placeholder="Sesuai KTP/Buku Rekening"
                    className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl bg-gray-50 focus:bg-white outline-none focus:ring-2 focus:ring-papua-primary focus:border-papua-primary transition-all font-medium uppercase text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                    Jabatan / Posisi
                  </label>
                  <div className="relative">
                    <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                    <input
                      type="text"
                      name="jabatan"
                      required
                      value={formData.jabatan}
                      onChange={handleInputChange}
                      placeholder="Contoh: Karyawan"
                      className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl bg-gray-50 focus:bg-white outline-none focus:ring-2 focus:ring-papua-primary focus:border-papua-primary transition-all font-medium text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                    Standar Gaji Pokok
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold text-sm pointer-events-none">Rp</span>
                    <input
                      type="number"
                      name="gajiPokok"
                      required
                      min="0"
                      value={formData.gajiPokok}
                      onChange={handleInputChange}
                      className="w-full pl-11 pr-4 py-3 border border-gray-200 rounded-xl bg-gray-50 focus:bg-white outline-none focus:ring-2 focus:ring-papua-primary focus:border-papua-primary transition-all font-medium text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                    Nomor HP
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                    <input
                      type="text"
                      name="noHp"
                      value={formData.noHp}
                      onChange={handleInputChange}
                      placeholder="Opsional (081...)"
                      className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl bg-gray-50 focus:bg-white outline-none focus:ring-2 focus:ring-papua-primary focus:border-papua-primary transition-all font-medium text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                    Tanggal Lahir
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                    <input
                      type="date"
                      name="tanggalLahir"
                      value={formData.tanggalLahir}
                      onChange={handleInputChange}
                      className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl bg-gray-50 focus:bg-white outline-none focus:ring-2 focus:ring-papua-primary focus:border-papua-primary transition-all font-medium text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                  Rekening Bank
                </label>
                <div className="relative">
                  <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                  <input
                    type="text"
                    name="rekeningBank"
                    value={formData.rekeningBank}
                    onChange={handleInputChange}
                    placeholder="Opsional (BCA - 123...)"
                    className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl bg-gray-50 focus:bg-white outline-none focus:ring-2 focus:ring-papua-primary focus:border-papua-primary transition-all font-medium text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                  Alamat Lengkap
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 w-5 h-5 text-gray-400 pointer-events-none" />
                  <textarea
                    name="alamat"
                    value={formData.alamat}
                    onChange={handleInputChange}
                    placeholder="Opsional"
                    rows={2}
                    className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl bg-gray-50 focus:bg-white outline-none focus:ring-2 focus:ring-papua-primary focus:border-papua-primary transition-all resize-none font-medium text-sm"
                  />
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="pt-6 border-t border-gray-100 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 hover:border-gray-300 text-gray-700 rounded-xl text-sm font-bold transition-all shadow-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-papua-primary hover:bg-gray-800 text-white rounded-xl text-sm font-bold transition-all shadow-sm flex items-center gap-2 hover:-translate-y-0.5"
                >
                  <Save className="w-4 h-4" /> {isEditing ? "Simpan Perubahan" : "Simpan Karyawan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL KARYAWAN */}
      {isModalDetailOpen && selectedKaryawan && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-xl shadow-xl w-full max-w-md overflow-hidden max-h-[92vh] overflow-y-auto pb-[env(safe-area-inset-bottom)] sm:pb-0">
            <div className="flex justify-between items-center p-5 border-b border-gray-100 bg-gray-50">
              <h2 className="text-lg font-bold text-papua-primary">Detail Karyawan</h2>
              <button
                onClick={() => setIsModalDetailOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <p className="text-xs text-gray-500 font-bold uppercase mb-1">Nama Lengkap</p>
                <p className="text-sm font-semibold text-gray-800">{selectedKaryawan.nama}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 font-bold uppercase mb-1">Jabatan</p>
                  <p className="text-sm font-semibold text-gray-800">{selectedKaryawan.jabatan}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-bold uppercase mb-1">Status</p>
                  <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${selectedKaryawan.statusAktif ? "bg-papua-green/10 text-papua-green" : "bg-papua-red/10 text-papua-red"}`}>
                    {selectedKaryawan.statusAktif ? "AKTIF" : "NONAKTIF"}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-bold uppercase mb-1">Gaji Pokok</p>
                <p className="text-sm font-semibold text-papua-primary">{formatRupiah(selectedKaryawan.gajiPokok)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-bold uppercase mb-1">Nomor HP</p>
                <p className="text-sm font-semibold text-gray-800">{selectedKaryawan.noHp || "-"}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-bold uppercase mb-1">Rekening Bank</p>
                <p className="text-sm font-semibold text-gray-800">{selectedKaryawan.rekeningBank || "-"}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-bold uppercase mb-1">Tanggal Lahir</p>
                <p className="text-sm font-semibold text-gray-800">
                  {selectedKaryawan.tanggalLahir ? new Date(selectedKaryawan.tanggalLahir).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : "-"}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-bold uppercase mb-1">Alamat Lengkap</p>
                <p className="text-sm font-semibold text-gray-800">{selectedKaryawan.alamat || "-"}</p>
              </div>
            </div>
            <div className="p-5 border-t border-gray-100 bg-gray-50 flex justify-end">
              <button
                onClick={() => setIsModalDetailOpen(false)}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-lg text-sm font-bold transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
