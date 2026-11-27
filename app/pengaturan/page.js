"use client";
import { useState } from "react";
import { collection, getDocs, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getDaftarTahun, NAMA_BULAN } from "@/lib/akuntansi";
import { BentoGrid, Tile, TileHeader, PageHeader, StatusBanner, selectKelas } from "@/components/ui/Bento";
import { hapusJurnalDoubleEntry } from "@/lib/firestore";
import {
  Settings,
  AlertTriangle,
  Trash2,
  CheckCircle2,
  X,
  ShieldAlert,
  Calendar,
} from "lucide-react";

export default function PengaturanPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });

  // State untuk Hapus Bulanan
  const [isBulanModalOpen, setIsBulanModalOpen] = useState(false);
  const [confirmTextBulan, setConfirmTextBulan] = useState("");
  const [bulanHapus, setBulanHapus] = useState(new Date().getMonth() + 1);
  const [tahunHapus, setTahunHapus] = useState(new Date().getFullYear());
  const [hapusJurnal, setHapusJurnal] = useState(true);
  const [hapusGaji, setHapusGaji] = useState(false);

  // State untuk Hapus Karyawan
  const [isKaryawanModalOpen, setIsKaryawanModalOpen] = useState(false);
  const [confirmTextKaryawan, setConfirmTextKaryawan] = useState("");

  // Kalimat validasi mutlak yang harus diketik user
  const REQUIRED_CONFIRM_TEXT = "SAYA YAKIN HAPUS DATA REP";
  const REQUIRED_CONFIRM_TEXT_BULAN = "HAPUS DATA BULAN INI";
  const REQUIRED_CONFIRM_TEXT_KARYAWAN = "HAPUS BUKU INDUK KARYAWAN";

  const handleOpenModal = () => {
    setConfirmText("");
    setStatus({ type: "", message: "" });
    setIsModalOpen(true);
  };

  const handleOpenBulanModal = () => {
    setConfirmTextBulan("");
    setStatus({ type: "", message: "" });
    setIsBulanModalOpen(true);
  };

  const handleOpenKaryawanModal = () => {
    setConfirmTextKaryawan("");
    setStatus({ type: "", message: "" });
    setIsKaryawanModalOpen(true);
  };

  const executeDeleteKaryawanData = async () => {
    if (confirmTextKaryawan !== REQUIRED_CONFIRM_TEXT_KARYAWAN) return;

    setIsDeleting(true);
    setStatus({
      type: "info",
      message: "Memulai proses penghapusan data karyawan...",
    });

    try {
      const batch = writeBatch(db);
      let totalDeleted = 0;

      const querySnapshot = await getDocs(collection(db, "karyawan"));
      querySnapshot.forEach((doc) => {
        batch.delete(doc.ref);
        totalDeleted++;
      });

      await batch.commit();

      setStatus({
        type: "success",
        message: `Berhasil! Total ${totalDeleted} data karyawan telah dihapus permanen.`,
      });
      setIsKaryawanModalOpen(false);
    } catch (error) {
      console.error("Error menghapus data karyawan:", error);
      setStatus({
        type: "error",
        message: "Gagal menghapus data karyawan. Periksa koneksi internet Anda.",
      });
    } finally {
      setIsDeleting(false);
      setTimeout(() => setStatus({ type: "", message: "" }), 5000);
    }
  };

  const executeDeleteBulanData = async () => {
    if (confirmTextBulan !== REQUIRED_CONFIRM_TEXT_BULAN) return;

    setIsDeleting(true);
    setStatus({
      type: "info",
      message: "Memproses penghapusan data bulanan...",
    });

    try {
      const targetCollections = [];
      if (hapusJurnal) targetCollections.push("jurnal");
      if (hapusGaji) targetCollections.push("gaji_bulanan");

      if (targetCollections.length === 0) {
        setStatus({ type: "error", message: "Pilih minimal satu jenis data untuk dihapus." });
        setIsDeleting(false);
        return;
      }

      let totalDeleted = 0;

      for (const colName of targetCollections) {
        const querySnapshot = await getDocs(collection(db, colName));
        const docsToDelete = [];

        querySnapshot.forEach((doc) => {
          const data = doc.data();
          let match = false;

          // 1. Coba cocokkan melalui data.tanggal ("YYYY-MM-DD")
          if (data.tanggal) {
            const parts = data.tanggal.split("-");
            if (parts.length === 3) {
              const y = Number(parts[0]);
              const m = Number(parts[1]);
              if (y === tahunHapus && m === bulanHapus) match = true;
            } else {
              // Fallback
              const d = new Date(data.tanggal);
              if (!isNaN(d) && d.getMonth() + 1 === bulanHapus && d.getFullYear() === tahunHapus) match = true;
            }
          }
          // 2. Coba cocokkan melalui data.timestamp (Firestore Timestamp)
          else if (data.timestamp) {
            const d = data.timestamp.toDate();
            if (d.getMonth() + 1 === bulanHapus && d.getFullYear() === tahunHapus) match = true;
          }
          // 3. Coba cocokkan melalui format spesifik lain
          else if (data.bulan && data.tahun) {
            if (Number(data.bulan) === bulanHapus && Number(data.tahun) === tahunHapus) match = true;
          } else if (data.periodeBulan && data.periodeTahun) {
            if (Number(data.periodeBulan) === bulanHapus && Number(data.periodeTahun) === tahunHapus) match = true;
          }

          if (match) {
            docsToDelete.push(doc);
          }
        });

        // Eksekusi penghapusan sesuai koleksi
        if (colName === "jurnal") {
          // Khusus Jurnal Umum: Pakai fungsi Reversal agar Saldo Akun ikut diperbarui secara presisi
          for (const docItem of docsToDelete) {
            try {
              const res = await hapusJurnalDoubleEntry(docItem.id);
              if (res.success) {
                totalDeleted++;
              } else {
                console.warn(`Gagal mereversal jurnal ${docItem.id}:`, res.message);
              }
            } catch (err) {
              console.error(`Error saat menghapus jurnal ${docItem.id}:`, err);
            }
          }
        } else {
          // Untuk koleksi lain (gaji_bulanan dsb), gunakan writeBatch biasa yang aman (di-chunk per 400 op)
          if (docsToDelete.length > 0) {
            const batches = [];
            let currentBatch = writeBatch(db);
            let opCount = 0;
            
            docsToDelete.forEach((docItem) => {
              currentBatch.delete(docItem.ref);
              totalDeleted++;
              opCount++;
              
              if (opCount === 400) {
                batches.push(currentBatch.commit());
                currentBatch = writeBatch(db);
                opCount = 0;
              }
            });
            
            if (opCount > 0) {
              batches.push(currentBatch.commit());
            }
            
            await Promise.all(batches);
          }
        }
      }

      setStatus({
        type: "success",
        message: `Berhasil! Total ${totalDeleted} dokumen dari bulan ${bulanHapus}/${tahunHapus} telah dihapus.`,
      });
      setIsBulanModalOpen(false);
    } catch (error) {
      console.error("Error menghapus data bulanan:", error);
      setStatus({
        type: "error",
        message: "Gagal menghapus data bulanan. Periksa koneksi internet Anda.",
      });
    } finally {
      setIsDeleting(false);
      setTimeout(() => setStatus({ type: "", message: "" }), 5000);
    }
  };

  const executeDeleteAllData = async () => {
    if (confirmText !== REQUIRED_CONFIRM_TEXT) return;

    setIsDeleting(true);
    setStatus({
      type: "info",
      message: "Memulai proses penghapusan permanen...",
    });

    try {
      // Daftar seluruh koleksi (tabel) di database SIK-REP
      const collectionsToDelete = [
        "jurnal",
        "karyawan",
        "panjar",
        "gaji_bulanan",
        "saldo_awal",
      ];

      // Menggunakan array of writeBatch untuk mendukung data yang lebih dari 500 operasi (Firebase limit)
      const batches = [];
      let currentBatch = writeBatch(db);
      let opCount = 0;
      let totalDeleted = 0;

      const pushOp = () => {
        opCount++;
        if (opCount >= 400) {
          batches.push(currentBatch.commit());
          currentBatch = writeBatch(db);
          opCount = 0;
        }
      };

      for (const colName of collectionsToDelete) {
        const querySnapshot = await getDocs(collection(db, colName));
        querySnapshot.forEach((doc) => {
          currentBatch.delete(doc.ref);
          totalDeleted++;
          pushOp();
        });
      }

      // Reset saldo semua akun di Buku Besar menjadi 0
      const akunSnapshot = await getDocs(collection(db, "akun"));
      akunSnapshot.forEach((doc) => {
        currentBatch.update(doc.ref, { saldo: 0 });
        pushOp();
      });

      // Eksekusi penghapusan massal dan update saldo secara parallel
      if (opCount > 0) {
        batches.push(currentBatch.commit());
      }
      await Promise.all(batches);

      setStatus({
        type: "success",
        message: `Berhasil! Total ${totalDeleted} dokumen dari seluruh unit usaha dan SDM telah dihapus permanen.`,
      });
      setIsModalOpen(false);
    } catch (error) {
      console.error("Error menghapus data:", error);
      setStatus({
        type: "error",
        message:
          "Gagal menghapus data. Periksa koneksi internet atau hak akses Firebase Anda.",
      });
    } finally {
      setIsDeleting(false);
      // Notifikasi akan hilang setelah 5 detik
      setTimeout(() => setStatus({ type: "", message: "" }), 5000);
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader title="Pengaturan Sistem" subtitle="Konfigurasi dan pengelolaan data tingkat lanjut" icon={Settings} />

      {status.message && status.type === "success" && <StatusBanner status={status} />}

      <BentoGrid>
        <Tile size="full" tone="red">
          <div className="flex items-center gap-3">
            <span className="grid place-items-center w-11 h-11 rounded-2xl bg-white/15 shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </span>
            <div>
              <p className="font-extrabold text-lg leading-tight">Zona Berbahaya</p>
              <p className="text-sm text-white/80">Semua tindakan di bawah menghapus data secara permanen dan meminta kalimat konfirmasi.</p>
            </div>
          </div>
        </Tile>

        {/* HAPUS DATA BULANAN */}
        <Tile size="md" rows={2} className="border-papua-red/25">
          <TileHeader icon={Calendar} title="Hapus Data Bulanan" subtitle="Hanya bulan terpilih, bulan lain aman" />
          <div className="grid grid-cols-2 gap-2 mb-4">
            <select value={bulanHapus} onChange={(e) => setBulanHapus(Number(e.target.value))} className={selectKelas} aria-label="Bulan">
              {NAMA_BULAN.map((nama, idx) => (
                <option key={nama} value={idx + 1}>{nama}</option>
              ))}
            </select>
            <select value={tahunHapus} onChange={(e) => setTahunHapus(Number(e.target.value))} className={selectKelas} aria-label="Tahun">
              {getDaftarTahun(tahunHapus).map((thn) => (
                <option key={thn} value={thn}>{thn}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2 mb-4">
            {[
              { label: "Jurnal Umum (Buku Besar & Laporan)", checked: hapusJurnal, set: setHapusJurnal },
              { label: "Rekapan & Slip Gaji Bulanan", checked: hapusGaji, set: setHapusGaji },
            ].map((o) => (
              <label key={o.label} className="flex items-center gap-3 p-3 rounded-2xl border border-papua-primary/10 bg-[#F5EFE6] cursor-pointer text-sm font-semibold">
                <input type="checkbox" checked={o.checked} onChange={(e) => o.set(e.target.checked)} className="w-5 h-5 accent-papua-red" />
                {o.label}
              </label>
            ))}
          </div>
          <p className="text-xs text-papua-primary/60 mb-4">Jurnal yang dihapus ikut dibalik saldonya agar laporan tetap benar.</p>
          <button
            onClick={handleOpenBulanModal}
            className="w-full flex items-center justify-center gap-2 rounded-2xl border-2 border-papua-red text-papua-red hover:bg-papua-red hover:text-white py-3 text-sm font-bold transition-colors"
          >
            <Trash2 className="w-5 h-5" /> Hapus Data Bulanan
          </button>
        </Tile>

        {/* HAPUS KARYAWAN */}
        <Tile size="md" tone="redSoft">
          <TileHeader icon={AlertTriangle} title="Hapus Buku Induk Karyawan" subtitle="Seluruh daftar karyawan" />
          <p className="text-sm opacity-80 leading-relaxed mb-4">
            Mengosongkan seluruh data karyawan secara permanen dan tidak dapat dipulihkan.
          </p>
          <button
            onClick={handleOpenKaryawanModal}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-white border-2 border-papua-red text-papua-red hover:bg-papua-red hover:text-white py-3 text-sm font-bold transition-colors"
          >
            <Trash2 className="w-5 h-5" /> Hapus Data Karyawan
          </button>
        </Tile>

        {/* HARD RESET */}
        <Tile size="md" tone="dark">
          <TileHeader icon={ShieldAlert} title="Hard Reset Sistem" subtitle="Kembali ke kondisi awal" />
          <p className="text-sm text-white/80 leading-relaxed mb-4">
            Menghapus <b>Jurnal Umum, Buku Induk Karyawan, Catatan Panjar, dan Rekapan Gaji</b> (termasuk data semua unit usaha) lalu
            mengembalikan saldo akun ke nol.
          </p>
          <button
            onClick={handleOpenModal}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-papua-red hover:bg-papua-red-dark text-white py-3 text-sm font-bold transition-colors"
          >
            <Trash2 className="w-5 h-5" /> Hard Reset Sistem
          </button>
        </Tile>
      </BentoGrid>

      {/* MODAL KONFIRMASI HAPUS BULANAN */}
      {isBulanModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden max-h-[92vh] overflow-y-auto transform transition-all pb-[env(safe-area-inset-bottom)] sm:pb-0">
            <div className="bg-papua-red p-6 flex flex-col items-center text-center relative">
              <button
                onClick={() => setIsBulanModalOpen(false)}
                className="absolute top-4 right-4 text-papua-red/30 hover:text-white transition-colors"
                disabled={isDeleting}
              >
                <X className="w-6 h-6" />
              </button>
              <div className="bg-white/20 p-3 rounded-full mb-3">
                <AlertTriangle className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-xl font-black text-white uppercase tracking-wider">
                Peringatan Hapus Bulanan
              </h2>
            </div>

            <div className="p-6 space-y-5 bg-gray-50">
              <p className="text-sm text-gray-700 text-center font-medium leading-relaxed">
                Anda akan menghapus data yang dipilih untuk bulan{" "}
                <span className="font-black text-papua-red">{bulanHapus}/{tahunHapus}</span> secara permanen.
              </p>

              {status.type === "error" && (
                <div className="p-3 bg-papua-red/20 text-papua-red text-xs font-bold rounded border border-papua-red/30 text-center">
                  {status.message}
                </div>
              )}

              <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-inner">
                <label className="block text-xs font-bold text-gray-600 mb-2 text-center uppercase">
                  Untuk melanjutkan, ketik kalimat di bawah ini:
                </label>
                <div className="text-center font-mono font-bold text-papua-red bg-papua-red/10 py-2 border border-papua-red/20 rounded mb-3 select-none">
                  {REQUIRED_CONFIRM_TEXT_BULAN}
                </div>
                <input
                  type="text"
                  value={confirmTextBulan}
                  onChange={(e) => setConfirmTextBulan(e.target.value)}
                  placeholder="Ketik persis seperti kalimat di atas..."
                  className="w-full border-2 border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-papua-red/100 focus:ring-2 focus:ring-papua-red/30 transition-all font-mono text-sm text-center"
                  autoComplete="off"
                  disabled={isDeleting}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBulanModalOpen(false)}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-bold hover:bg-gray-100 transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  onClick={executeDeleteBulanData}
                  disabled={confirmTextBulan !== REQUIRED_CONFIRM_TEXT_BULAN || isDeleting}
                  className="flex-1 flex justify-center items-center gap-2 px-4 py-3 bg-papua-red text-white rounded-lg font-bold hover:bg-papua-red transition-colors disabled:opacity-30 disabled:hover:bg-papua-red shadow-lg"
                >
                  {isDeleting ? "Menghapus..." : "Hapus Data Bulan Ini"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI KEAMANAN LAPIS GANDA */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden max-h-[92vh] overflow-y-auto transform transition-all pb-[env(safe-area-inset-bottom)] sm:pb-0">
            <div className="bg-papua-red p-6 flex flex-col items-center text-center relative">
              <button
                onClick={() => setIsModalOpen(false)}
                className="absolute top-4 right-4 text-papua-red/30 hover:text-white transition-colors"
                disabled={isDeleting}
              >
                <X className="w-6 h-6" />
              </button>
              <div className="bg-white/20 p-3 rounded-full mb-3">
                <AlertTriangle className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-xl font-black text-white uppercase tracking-wider">
                Peringatan Kritis!
              </h2>
            </div>

            <div className="p-6 space-y-5 bg-gray-50">
              <p className="text-sm text-gray-700 text-center font-medium leading-relaxed">
                Anda akan menghapus seluruh data keuangan dan SDM Yayasan Rumah
                Etnik Papua secara{" "}
                <span className="font-black text-papua-red">PERMANEN</span>.
                Tindakan ini tidak bisa dibatalkan meskipun oleh administrator
                database.
              </p>

              {status.type === "error" && (
                <div className="p-3 bg-papua-red/20 text-papua-red text-xs font-bold rounded border border-papua-red/30 text-center">
                  {status.message}
                </div>
              )}

              <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-inner">
                <label className="block text-xs font-bold text-gray-600 mb-2 text-center uppercase">
                  Untuk melanjutkan, ketik kalimat di bawah ini:
                </label>
                <div className="text-center font-mono font-bold text-papua-red bg-papua-red/10 py-2 border border-papua-red/20 rounded mb-3 select-none">
                  {REQUIRED_CONFIRM_TEXT}
                </div>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="Ketik persis seperti kalimat di atas..."
                  className="w-full border-2 border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-papua-red/100 focus:ring-2 focus:ring-papua-red/30 transition-all font-mono text-sm text-center"
                  autoComplete="off"
                  disabled={isDeleting}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-bold hover:bg-gray-100 transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  onClick={executeDeleteAllData}
                  disabled={confirmText !== REQUIRED_CONFIRM_TEXT || isDeleting}
                  className="flex-1 flex justify-center items-center gap-2 px-4 py-3 bg-papua-red text-white rounded-lg font-bold hover:bg-papua-red transition-colors disabled:opacity-30 disabled:hover:bg-papua-red shadow-lg"
                >
                  {isDeleting ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Menghapus...
                    </>
                  ) : (
                    "Hapus Permanen"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS KARYAWAN */}
      {isKaryawanModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden max-h-[92vh] overflow-y-auto transform transition-all pb-[env(safe-area-inset-bottom)] sm:pb-0">
            <div className="bg-papua-red p-6 flex flex-col items-center text-center relative">
              <button
                onClick={() => setIsKaryawanModalOpen(false)}
                className="absolute top-4 right-4 text-papua-red/30 hover:text-white transition-colors"
                disabled={isDeleting}
              >
                <X className="w-6 h-6" />
              </button>
              <div className="bg-white/20 p-3 rounded-full mb-3">
                <AlertTriangle className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-xl font-black text-white uppercase tracking-wider">
                Peringatan Kritis!
              </h2>
            </div>

            <div className="p-6 space-y-5 bg-gray-50">
              <p className="text-sm text-gray-700 text-center font-medium leading-relaxed">
                Anda akan menghapus seluruh data pada{" "}
                <span className="font-black text-papua-red">Buku Induk Karyawan</span> secara{" "}
                <span className="font-black text-papua-red">PERMANEN</span>.
                Semua data karyawan akan hilang dan tidak dapat dipulihkan kembali.
              </p>

              {status.type === "error" && (
                <div className="p-3 bg-papua-red/20 text-papua-red text-xs font-bold rounded border border-papua-red/30 text-center">
                  {status.message}
                </div>
              )}

              <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-inner">
                <label className="block text-xs font-bold text-gray-600 mb-2 text-center uppercase">
                  Untuk melanjutkan, ketik kalimat di bawah ini:
                </label>
                <div className="text-center font-mono font-bold text-papua-red bg-papua-red/10 py-2 border border-papua-red/20 rounded mb-3 select-none">
                  {REQUIRED_CONFIRM_TEXT_KARYAWAN}
                </div>
                <input
                  type="text"
                  value={confirmTextKaryawan}
                  onChange={(e) => setConfirmTextKaryawan(e.target.value)}
                  placeholder="Ketik persis seperti kalimat di atas..."
                  className="w-full border-2 border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-papua-red/100 focus:ring-2 focus:ring-papua-red/30 transition-all font-mono text-sm text-center"
                  autoComplete="off"
                  disabled={isDeleting}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsKaryawanModalOpen(false)}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-bold hover:bg-gray-100 transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  onClick={executeDeleteKaryawanData}
                  disabled={confirmTextKaryawan !== REQUIRED_CONFIRM_TEXT_KARYAWAN || isDeleting}
                  className="flex-1 flex justify-center items-center gap-2 px-4 py-3 bg-papua-red text-white rounded-lg font-bold hover:bg-papua-red transition-colors disabled:opacity-30 disabled:hover:bg-papua-red shadow-lg"
                >
                  {isDeleting ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Menghapus...
                    </>
                  ) : (
                    "Hapus Data Karyawan"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
