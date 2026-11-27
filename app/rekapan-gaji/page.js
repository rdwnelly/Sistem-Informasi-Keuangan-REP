"use client";
import { useState, useEffect, useCallback } from "react";
import {
  collection,
  getDocs,
  getDoc,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { tambahJurnalDoubleEntry, hapusJurnalDoubleEntry } from "@/lib/firestore";
import { tanggalHariIni, getDaftarTahun } from "@/lib/akuntansi";
import { susunPesanSlipWA, nomorSlip, tanggalSlip, INFO_YAYASAN } from "@/lib/slipGaji";
import { BentoGrid, Tile, StatTile, PageHeader, ActionChip, selectKelas } from "@/components/ui/Bento";
import {
  Calculator,
  Printer,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Save,
  X,
  Plus,
  Send,
  TrendingUp,
  TrendingDown,
  Clock,
  Wallet,
  Eye,
  PlusCircle,
  Trash2,
  Pencil,
  Sliders,
  BookCheck,
  Undo2,
  AlertTriangle,
  CheckCheck,
  Smartphone,
  ExternalLink,
} from "lucide-react";
import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";

export default function RekapanGajiPage() {
  const [dataRekapan, setDataRekapan] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({ type: "", message: "" });
  const [isSendingWa, setIsSendingWa] = useState(false);
  // Kirim slip via WhatsApp tanpa bot: { data, nomor, pesan, file, fileName, urlChat, urlPdf, menyiapkan }
  const [kirimSlip, setKirimSlip] = useState(null);
  const [isAntreanOpen, setIsAntreanOpen] = useState(false);

  // Posting gaji ke Jurnal Umum
  const [isPostingModalOpen, setIsPostingModalOpen] = useState(false);
  const [tanggalPosting, setTanggalPosting] = useState(tanggalHariIni());
  const [isPosting, setIsPosting] = useState(false);
  const [panjarBelumTerjurnal, setPanjarBelumTerjurnal] = useState({ jumlah: 0, total: 0 });

  const dateNow = new Date();
  const [bulan, setBulan] = useState(dateNow.getMonth() + 1);
  const [tahun, setTahun] = useState(dateNow.getFullYear());

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeKaryawan, setActiveKaryawan] = useState(null);
  const [dataCetakList, setDataCetakList] = useState([]);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [isCetakTabel, setIsCetakTabel] = useState(false);

  // Dynamic Custom Salary Items & Standard Component Labels
  const [customKomponen, setCustomKomponen] = useState([]);
  const [isManageItemModalOpen, setIsManageItemModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("custom"); // "custom" | "standard"
  const [newNamaItem, setNewNamaItem] = useState("");
  const [newTipeItem, setNewTipeItem] = useState("pemasukan"); // "pemasukan" | "potongan"
  const [editingItem, setEditingItem] = useState(null); // { id, nama, tipe }
  const [isAddingItem, setIsAddingItem] = useState(false);

  const defaultStandardLabels = {
    lembur: "Lembur",
    thr: "Bonus THR",
    homestay: "Bonus Homestay",
    tidakHadir: "Tidak Hadir",
    kasbonLama: "Kasbon",
    dendaKostum: "Terlambat / Kostum",
    kasbonMakanan: "Kasbon Makanan",
    potonganBulanan: "Potongan Bulanan",
    panjar: "Panjar",
  };
  const [standardLabels, setStandardLabels] = useState(defaultStandardLabels);
  const [editingStandardKey, setEditingStandardKey] = useState(null);
  const [editingStandardValue, setEditingStandardValue] = useState("");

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

  // PERBAIKAN FUNGSI TERBILANG (Anti "Nol Ribu")
  const terbilangHelper = (angka) => {
    const bilangan = [
      "",
      "Satu",
      "Dua",
      "Tiga",
      "Empat",
      "Lima",
      "Enam",
      "Tujuh",
      "Delapan",
      "Sembilan",
      "Sepuluh",
      "Sebelas",
    ];
    if (angka < 12) return " " + bilangan[angka];
    if (angka < 20) return terbilangHelper(angka - 10) + " Belas";
    if (angka < 100)
      return (
        terbilangHelper(Math.floor(angka / 10)) +
        " Puluh" +
        terbilangHelper(angka % 10)
      );
    if (angka < 200) return " Seratus" + terbilangHelper(angka - 100);
    if (angka < 1000)
      return (
        terbilangHelper(Math.floor(angka / 100)) +
        " Ratus" +
        terbilangHelper(angka % 100)
      );
    if (angka < 2000) return " Seribu" + terbilangHelper(angka - 1000);
    if (angka < 1000000)
      return (
        terbilangHelper(Math.floor(angka / 1000)) +
        " Ribu" +
        terbilangHelper(angka % 1000)
      );
    if (angka < 1000000000)
      return (
        terbilangHelper(Math.floor(angka / 1000000)) +
        " Juta" +
        terbilangHelper(angka % 1000000)
      );
    return "";
  };

  const terbilang = (angka) => {
    if (angka === 0) return "Nol";
    return terbilangHelper(angka).trim().replace(/\s+/g, " "); // Menghapus spasi ganda
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // Ambil daftar komponen gaji custom
      const snapCustom = await getDocs(collection(db, "komponen_gaji_custom"));
      const listCustom = [];
      snapCustom.forEach((docSnap) => {
        listCustom.push({ id: docSnap.id, ...docSnap.data() });
      });
      setCustomKomponen(listCustom);

      // Ambil kustomisasi label komponen standar (bawaan sistem)
      const snapLabels = await getDoc(doc(db, "pengaturan_gaji", "standard_labels"));
      if (snapLabels.exists()) {
        setStandardLabels((prev) => ({ ...prev, ...snapLabels.data() }));
      }

      const qKaryawan = query(
        collection(db, "karyawan"),
        where("statusAktif", "==", true),
      );
      const snapKaryawan = await getDocs(qKaryawan);
      const listKaryawan = [];
      snapKaryawan.forEach((doc) =>
        listKaryawan.push({ id: doc.id, ...doc.data() }),
      );

      const qPanjar = query(collection(db, "panjar"));
      const snapPanjar = await getDocs(qPanjar);
      const rekapPanjar = {};
      const belumTerjurnal = { jumlah: 0, total: 0 };
      const catatanPanjarObj = {};

      snapPanjar.forEach((doc) => {
        const p = doc.data();
        const pDate = new Date(p.tanggal);
        if (pDate.getMonth() + 1 === bulan && pDate.getFullYear() === tahun) {
          rekapPanjar[p.karyawanId] = (rekapPanjar[p.karyawanId] || 0) + p.nominal;
          if (!p.jurnalId) {
            belumTerjurnal.jumlah += 1;
            belumTerjurnal.total += Number(p.nominal) || 0;
          }

          const tglStr = pDate.toLocaleDateString("id-ID", { day: '2-digit', month: '2-digit' });
          const noteText = `Panjar ${tglStr}: Rp${new Intl.NumberFormat("id-ID").format(p.nominal)}`;

          if (!catatanPanjarObj[p.karyawanId]) catatanPanjarObj[p.karyawanId] = [];
          catatanPanjarObj[p.karyawanId].push(noteText);
        }
      });

      const qGaji = query(
        collection(db, "gaji_bulanan"),
        where("periodeBulan", "==", bulan),
        where("periodeTahun", "==", tahun),
      );
      const snapGaji = await getDocs(qGaji);
      const mapGajiTersimpan = {};
      snapGaji.forEach((doc) => {
        mapGajiTersimpan[doc.data().idKaryawan] = doc.data();
      });

      const hasilGabungan = listKaryawan.map((karyawan) => {
        const tersimpan = mapGajiTersimpan[karyawan.id];
        const totalPanjarBulanIni = rekapPanjar[karyawan.id] || 0;
        const autoCatatanPanjar = catatanPanjarObj[karyawan.id] ? catatanPanjarObj[karyawan.id].join(", ") : "";

        // Sinkronisasi data master karyawan (Gaji Pokok, Jabatan, Nama, dsb) langsung dari Buku Induk Karyawan
        const gajiPokokTerkini =
          karyawan.gajiPokok !== undefined && karyawan.gajiPokok !== null
            ? Number(karyawan.gajiPokok)
            : (Number(tersimpan?.gajiPokok) || 0);

        if (tersimpan) {
          let mergedCatatan = tersimpan.catatan || "";
          if (autoCatatanPanjar && !mergedCatatan.includes("Panjar")) {
            mergedCatatan = mergedCatatan ? `${mergedCatatan} | ${autoCatatanPanjar}` : autoCatatanPanjar;
          }

          return {
            ...tersimpan,
            gajiPokok: gajiPokokTerkini,
            jabatan: karyawan.jabatan || tersimpan.jabatan || "KARYAWAN",
            panjar: totalPanjarBulanIni,
            catatan: mergedCatatan,
            namaKaryawan: karyawan.nama,
            hariHadir: tersimpan.hariHadir !== undefined ? tersimpan.hariHadir : 28,
            noHp: karyawan.noHp || tersimpan.noHp || "",
            rekeningBank: karyawan.rekeningBank || tersimpan.rekeningBank || "",
            customItems: tersimpan.customItems || {},
          };
        }

        return {
          idKaryawan: karyawan.id,
          namaKaryawan: karyawan.nama,
          jabatan: karyawan.jabatan || "KARYAWAN",
          hariHadir: 28,
          gajiPokok: gajiPokokTerkini,
          lembur: 0,
          thr: 0,
          homestay: 0,
          dendaKostum: 0,
          izin: 0,
          kasbonLama: 0,
          kasbonMakanan: 0,
          potonganBulanan: 0,
          panjar: totalPanjarBulanIni,
          tidakHadir: 0,
          customItems: {},
          catatan: autoCatatanPanjar,
          isSaved: false,
          noHp: karyawan.noHp || "",
          rekeningBank: karyawan.rekeningBank || "",
        };
      });

      hasilGabungan.sort((a, b) =>
        a.namaKaryawan.localeCompare(b.namaKaryawan),
      );
      setDataRekapan(hasilGabungan);
      setPanjarBelumTerjurnal(belumTerjurnal);
    } catch (error) {
      console.error("Error fetching data:", error);
      setStatus({
        type: "error",
        message: "Gagal memuat sistem kalkulasi gaji.",
      });
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun]);

  const handleSaveStandardLabel = async (key, val) => {
    const newName = val.trim() || defaultStandardLabels[key];
    const updated = { ...standardLabels, [key]: newName };
    setStandardLabels(updated);
    setEditingStandardKey(null);
    try {
      await setDoc(doc(db, "pengaturan_gaji", "standard_labels"), updated, { merge: true });
      setStatus({
        type: "success",
        message: `Label komponen bawaan "${newName}" berhasil diperbarui!`,
      });
    } catch (err) {
      console.error("Error saving standard label:", err);
      setStatus({ type: "error", message: "Gagal menyimpan label komponen." });
    }
    setTimeout(() => setStatus({ type: "", message: "" }), 3000);
  };

  const getSlipLists = (cetakData) => {
    const customPemasukanItems = customKomponen.filter((k) => k.tipe === "pemasukan");
    const customPotonganItems = customKomponen.filter((k) => k.tipe === "potongan");

    const incomeList = [
      { label: "1. Gaji Pokok", value: Number(cetakData.gajiPokok) || 0 },
      { label: `2. ${standardLabels.lembur || "Lembur"}`, value: Number(cetakData.lembur) || 0 },
      { label: `3. ${standardLabels.thr || "Bonus THR"} / ${standardLabels.homestay || "Homestay"}`, value: (Number(cetakData.thr) || 0) + (Number(cetakData.homestay) || 0) },
      ...customPemasukanItems.map((k, idx) => ({
        label: `${idx + 4}. ${k.nama}`,
        value: Number(cetakData.customItems?.[k.id]) || 0,
      })),
    ];

    const deductionList = [
      { label: `1. ${standardLabels.kasbonLama || "Kasbon"}`, value: Number(cetakData.kasbonLama) || 0 },
      { label: `2. ${standardLabels.dendaKostum || "Terlambat / Kostum"}`, value: Number(cetakData.dendaKostum) || 0 },
      { label: `3. ${standardLabels.kasbonMakanan || "Kasbon Makanan"}`, value: Number(cetakData.kasbonMakanan) || 0 },
      { label: `4. ${standardLabels.potonganBulanan || "Potongan Bulanan"}`, value: Number(cetakData.potonganBulanan) || 0 },
      { label: `5. ${standardLabels.panjar || "Panjar"}`, value: Number(cetakData.panjar) || 0 },
      { label: `6. ${standardLabels.tidakHadir || "Tidak Hadir"}`, value: Number(cetakData.tidakHadir) || 0 },
      ...customPotonganItems.map((k, idx) => ({
        label: `${idx + 7}. ${k.nama}`,
        value: Number(cetakData.customItems?.[k.id]) || 0,
      })),
    ];

    const totalPenghasilan = incomeList.reduce((s, p) => s + p.value, 0);
    const totalPotongan = deductionList.reduce((s, p) => s + p.value, 0);
    const netGajiCetak = totalPenghasilan - totalPotongan;

    const maxRows = Math.max(incomeList.length, deductionList.length, 6);

    return { incomeList, deductionList, totalPenghasilan, totalPotongan, netGajiCetak, maxRows };
  };

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const hitungPemasukan = useCallback(
    (data) => {
      const stdPemasukan =
        (Number(data.gajiPokok) || 0) +
        (Number(data.lembur) || 0) +
        (Number(data.thr) || 0) +
        (Number(data.homestay) || 0);

      const customPemasukan = customKomponen
        .filter((k) => k.tipe === "pemasukan")
        .reduce((acc, k) => acc + (Number(data.customItems?.[k.id]) || 0), 0);

      return stdPemasukan + customPemasukan;
    },
    [customKomponen]
  );

  const hitungPotongan = useCallback(
    (data) => {
      const stdPotongan =
        (Number(data.dendaKostum) || 0) +
        (Number(data.izin) || 0) +
        (Number(data.kasbonLama) || 0) +
        (Number(data.kasbonMakanan) || 0) +
        (Number(data.potonganBulanan) || 0) +
        (Number(data.panjar) || 0) +
        (Number(data.tidakHadir) || 0);

      const customPotongan = customKomponen
        .filter((k) => k.tipe === "potongan")
        .reduce((acc, k) => acc + (Number(data.customItems?.[k.id]) || 0), 0);

      return stdPotongan + customPotongan;
    },
    [customKomponen]
  );

  const hitungNetGaji = useCallback(
    (data) => hitungPemasukan(data) - hitungPotongan(data),
    [hitungPemasukan, hitungPotongan]
  );

  const openModalKalkulator = (karyawan) => {
    setActiveKaryawan({
      ...karyawan,
      tidakHadir: karyawan.tidakHadir || 0,
      kasbonLama: karyawan.kasbonLama || 0,
      kasbonMakanan: karyawan.kasbonMakanan || 0,
      dendaKostum: karyawan.dendaKostum || 0,
      potonganBulanan: karyawan.potonganBulanan || 0,
      panjar: karyawan.panjar || 0,
      lembur: karyawan.lembur || 0,
      thr: karyawan.thr || 0,
      homestay: karyawan.homestay || 0,
      customItems: karyawan.customItems ? { ...karyawan.customItems } : {},
      catatan: karyawan.catatan || "",
    });
    setIsModalOpen(true);
  };

  const handleCustomItemChange = (itemId, value) => {
    setActiveKaryawan((prev) => ({
      ...prev,
      customItems: {
        ...(prev.customItems || {}),
        [itemId]: Number(value) || 0,
      },
    }));
  };

  const handleTambahCustomItem = async (e) => {
    e.preventDefault();
    if (!newNamaItem.trim()) return;

    setIsAddingItem(true);
    try {
      await addDoc(collection(db, "komponen_gaji_custom"), {
        nama: newNamaItem.trim(),
        tipe: newTipeItem,
        createdAt: new Date().toISOString(),
      });
      setNewNamaItem("");
      setStatus({
        type: "success",
        message: `Komponen gaji "${newNamaItem.trim()}" berhasil ditambahkan!`,
      });
      fetchData();
    } catch (error) {
      console.error("Error adding custom item:", error);
      setStatus({ type: "error", message: "Gagal menambahkan komponen gaji." });
    } finally {
      setIsAddingItem(false);
      setTimeout(() => setStatus({ type: "", message: "" }), 3000);
    }
  };

  const handleStartEdit = (item) => {
    setEditingItem({ id: item.id, nama: item.nama, tipe: item.tipe });
  };

  const handleUpdateCustomItem = async (e) => {
    e.preventDefault();
    if (!editingItem || !editingItem.nama.trim()) return;

    setIsAddingItem(true);
    try {
      await updateDoc(doc(db, "komponen_gaji_custom", editingItem.id), {
        nama: editingItem.nama.trim(),
        tipe: editingItem.tipe,
        updatedAt: new Date().toISOString(),
      });
      setStatus({
        type: "success",
        message: `Komponen gaji "${editingItem.nama.trim()}" berhasil diperbarui!`,
      });
      setEditingItem(null);
      fetchData();
    } catch (error) {
      console.error("Error updating custom item:", error);
      setStatus({ type: "error", message: "Gagal memperbarui komponen gaji." });
    } finally {
      setIsAddingItem(false);
      setTimeout(() => setStatus({ type: "", message: "" }), 3000);
    }
  };

  const handleHapusCustomItem = async (id, nama) => {
    if (!confirm(`Yakin ingin menghapus komponen gaji "${nama}"?`)) return;

    try {
      if (editingItem?.id === id) setEditingItem(null);
      await deleteDoc(doc(db, "komponen_gaji_custom", id));
      setStatus({
        type: "success",
        message: `Komponen gaji "${nama}" berhasil dihapus.`,
      });
      fetchData();
    } catch (error) {
      console.error("Error deleting custom item:", error);
      setStatus({ type: "error", message: "Gagal menghapus komponen gaji." });
    }
    setTimeout(() => setStatus({ type: "", message: "" }), 3000);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setActiveKaryawan((prev) => {
      const updatedValue = name === "catatan" ? value : Number(value);
      const updated = { ...prev, [name]: updatedValue };

      if (name === "hariHadir") {
        const hari = Number(value);
        if (hari < 28) {
          const potonganPerHari = updated.gajiPokok / 28;
          updated.tidakHadir = Math.round(potonganPerHari * (28 - hari));
        } else {
          updated.tidakHadir = 0;
        }
      }

      return updated;
    });
  };

  const handleSimpanRekapan = async (e) => {
    e.preventDefault();
    if (activeKaryawan?.jurnalGajiId) {
      setStatus({
        type: "error",
        message: "Gaji ini sudah diposting ke Jurnal Umum. Batalkan posting terlebih dahulu sebelum mengubah kalkulasi.",
      });
      setIsModalOpen(false);
      setTimeout(() => setStatus({ type: "", message: "" }), 5000);
      return;
    }
    setStatus({ type: "info", message: "Menyimpan rekapan ke database..." });

    try {
      const docId = `${tahun}_${bulan}_${activeKaryawan.idKaryawan}`;
      const dataToSave = {
        ...activeKaryawan,
        periodeBulan: bulan,
        periodeTahun: tahun,
        netGaji: hitungNetGaji(activeKaryawan),
        tanggalKalkulasi: new Date().toISOString(),
        isSaved: true,
      };
      await setDoc(doc(db, "gaji_bulanan", docId), dataToSave);
      setStatus({
        type: "success",
        message: "Rekapan gaji berhasil disimpan!",
      });
      setIsModalOpen(false);
      fetchData();
    } catch (error) {
      setStatus({ type: "error", message: "Gagal menyimpan rekapan." });
    }
    setTimeout(() => setStatus({ type: "", message: "" }), 3000);
  };

  // ======================= POSTING GAJI KE JURNAL =======================
  const kandidatPosting = dataRekapan.filter(
    (d) => d.isSaved && !d.jurnalGajiId && hitungNetGaji(d) > 0,
  );
  const jumlahBelumDisimpan = dataRekapan.filter((d) => !d.isSaved).length;
  const totalKandidatPosting = kandidatPosting.reduce((s, d) => s + hitungNetGaji(d), 0);

  const handlePostingGaji = async () => {
    if (kandidatPosting.length === 0) return;
    setIsPosting(true);
    const periodeStr = `${namaBulan[bulan - 1]} ${tahun}`;
    const gagal = [];
    for (const d of kandidatPosting) {
      const nominal = hitungNetGaji(d);
      const res = await tambahJurnalDoubleEntry(
        tanggalPosting,
        `Pembayaran gaji ${periodeStr} - ${d.namaKaryawan}`,
        "biaya_gaji_karyawan",
        "kas",
        nominal,
        {
          sumber: "gaji",
          sumberRef: { koleksi: "gaji_bulanan", id: `${tahun}_${bulan}_${d.idKaryawan}`, field: "jurnalGajiId" },
          sumberUpdate: { netGajiDiposting: nominal, tanggalPosting },
        },
      );
      if (!res.success) gagal.push(`${d.namaKaryawan}: ${res.message}`);
    }
    setIsPosting(false);
    setIsPostingModalOpen(false);
    setStatus(
      gagal.length
        ? { type: "error", message: `Sebagian gagal diposting. ${gagal.join(" | ")}` }
        : { type: "success", message: `${kandidatPosting.length} gaji berhasil diposting ke Jurnal Umum (Biaya Gaji Karyawan / KAS).` },
    );
    fetchData();
    setTimeout(() => setStatus({ type: "", message: "" }), 6000);
  };

  const handleBatalPosting = async (d) => {
    if (!window.confirm(`Batalkan posting gaji ${d.namaKaryawan}? Jurnal pembayaran gaji akan dihapus dan saldo KAS dikembalikan.`)) return;
    const res = await hapusJurnalDoubleEntry(d.jurnalGajiId);
    if (!res.success && res.message.includes("tidak ditemukan")) {
      // Jurnal sudah terhapus di tempat lain: cukup lepas tautannya
      await updateDoc(doc(db, "gaji_bulanan", `${tahun}_${bulan}_${d.idKaryawan}`), { jurnalGajiId: deleteField() });
    } else if (!res.success) {
      setStatus({ type: "error", message: res.message });
      return;
    }
    setStatus({ type: "success", message: `Posting gaji ${d.namaKaryawan} dibatalkan. Kalkulasi bisa diubah kembali.` });
    fetchData();
    setTimeout(() => setStatus({ type: "", message: "" }), 4000);
  };

  const handleCetakSlip = (data) => {
    setDataCetakList([data]);
    setTimeout(() => window.print(), 500);
  };

  const handlePreviewSlip = (data) => {
    setPreviewData(data);
    setIsPreviewModalOpen(true);
  };

  // ======================= KIRIM SLIP VIA WHATSAPP (TANPA BOT) =======================
  // Memakai fitur bawaan perangkat:
  //  1. Bagikan PDF  -> menu "Bagikan" HP/laptop (Web Share API), pilih WhatsApp, PDF langsung terlampir
  //  2. Kirim teks   -> wa.me membuka chat karyawan dengan rincian slip lengkap, tinggal tekan Kirim
  const normalisasiNomorWA = (raw) => {
    let p = String(raw || "").replace(/\D/g, "");
    if (p.startsWith("0")) p = "62" + p.slice(1);
    else if (p.startsWith("8")) p = "62" + p;
    return /^62\d{8,13}$/.test(p) ? p : null;
  };

  const periodeTeks = (data) => `${namaBulan[(data.periodeBulan || bulan) - 1]} ${data.periodeTahun || tahun}`;

  // Nomor urut karyawan di rekapan (dipakai untuk No. Slip di PDF & WhatsApp)
  const urutanSlip = (data) => dataRekapan.findIndex((k) => k.idKaryawan === data.idKaryawan) + 1;

  // Pesan WhatsApp disusun dengan struktur yang sama persis dengan PDF slip (lib/slipGaji.js)
  const susunPesanWA = (data, { lampiranPdf = true } = {}) => {
    const { incomeList, deductionList, totalPenghasilan, totalPotongan, netGajiCetak } = getSlipLists(data);
    return susunPesanSlipWA({
      namaKaryawan: data.namaKaryawan,
      jabatan: data.jabatan,
      rekeningBank: data.rekeningBank,
      hariHadir: data.hariHadir,
      catatan: data.catatan,
      bulan: data.periodeBulan || bulan,
      tahun: data.periodeTahun || tahun,
      urutan: urutanSlip(data),
      tanggalKalkulasi: data.tanggalKalkulasi,
      incomeList,
      deductionList,
      totalPenghasilan,
      totalPotongan,
      netGaji: netGajiCetak,
      terbilangTeks: terbilang(netGajiCetak),
      lampiranPdf,
    });
  };

  // Render slip ke PDF A4 (794 x 1123 px)
  const buatPdfSlip = async (data) => {
    setDataCetakList([data]);
    await new Promise((resolve) => setTimeout(resolve, 600));
    const slipElement = document.querySelector(".slip-container");
    if (!slipElement) throw new Error("Elemen slip gaji tidak ditemukan");

    const cetakArea = slipElement.parentElement;
    const originalClasses = cetakArea.className;
    cetakArea.className = "print:block font-sans text-black bg-white w-[794px] min-h-[1123px] p-6 fixed top-0 left-[-9999px] z-[-1]";
    let canvas;
    try {
      canvas = await html2canvas(slipElement, { scale: 2, useCORS: true });
    } finally {
      cetakArea.className = originalClasses;
      setDataCetakList([]);
    }

    const imgData = canvas.toDataURL("image/jpeg", 0.85);
    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfPageHeight = pdf.internal.pageSize.getHeight();
    let pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    if (pdfHeight > pdfPageHeight) pdfHeight = pdfPageHeight;
    pdf.addImage(imgData, "JPEG", 0, 0, pdfWidth, pdfHeight);

    const fileName = `Slip_Gaji_${data.namaKaryawan.replace(/\s+/g, "_")}_${periodeTeks(data).replace(" ", "_")}.pdf`;
    const file = new File([pdf.output("blob")], fileName, { type: "application/pdf" });
    return { file, fileName };
  };

  const tandaiTerkirim = async (data, nomor, cara) => {
    const slipTerkirim = { waktu: new Date().toISOString(), nomor, cara };
    try {
      await updateDoc(doc(db, "gaji_bulanan", `${tahun}_${bulan}_${data.idKaryawan}`), { slipTerkirim });
    } catch (err) {
      console.warn("Gagal menandai slip terkirim:", err);
    }
    setDataRekapan((prev) => prev.map((d) => (d.idKaryawan === data.idKaryawan ? { ...d, slipTerkirim } : d)));
  };

  // Pastikan karyawan punya nomor WA valid; bila belum, minta sekali lalu simpan ke Buku Induk
  const pastikanNomor = async (data) => {
    const tersimpan = normalisasiNomorWA(data.noHp);
    if (tersimpan) return tersimpan;
    const input = window.prompt(
      `Nomor WhatsApp ${data.namaKaryawan} belum tersimpan atau tidak valid.\nMasukkan nomor (contoh: 081234567890). Nomor akan disimpan ke Data Karyawan.`,
      data.noHp || "",
    );
    if (input === null) return null;
    const nomor = normalisasiNomorWA(input);
    if (!nomor) {
      alert("Nomor WhatsApp tidak valid. Gunakan format 08xxxxxxxxxx atau 628xxxxxxxxxx.");
      return null;
    }
    try {
      await updateDoc(doc(db, "karyawan", data.idKaryawan), { noHp: input.trim() });
      setDataRekapan((prev) => prev.map((d) => (d.idKaryawan === data.idKaryawan ? { ...d, noHp: input.trim() } : d)));
    } catch (err) {
      console.warn("Gagal menyimpan nomor ke data karyawan:", err);
    }
    return nomor;
  };

  const tutupKirimSlip = () => {
    setKirimSlip((prev) => {
      if (prev?.urlPdf) URL.revokeObjectURL(prev.urlPdf);
      return null;
    });
  };

  // Tombol WA: siapkan PDF + pesan, lalu tampilkan pilihan kirim (satu klik)
  const handleKirimWA = async (data) => {
    if (!data.isSaved || isSendingWa) return;
    const nomor = await pastikanNomor(data);
    if (!nomor) return;

    setIsSendingWa(true);
    setKirimSlip({ data, nomor, menyiapkan: true });
    try {
      const pesan = susunPesanWA(data, { lampiranPdf: true });
      const pesanChat = susunPesanWA(data, { lampiranPdf: false });
      const { file, fileName } = await buatPdfSlip(data);
      setKirimSlip({
        data,
        nomor,
        pesan,
        file,
        fileName,
        pesanChat,
        urlChat: `https://wa.me/${nomor}?text=${encodeURIComponent(pesanChat)}`,
        urlPdf: URL.createObjectURL(file),
        bisaBagikan: typeof navigator !== "undefined" && !!navigator.canShare && navigator.canShare({ files: [file] }),
        menyiapkan: false,
      });
    } catch (error) {
      console.error("Gagal menyiapkan slip:", error);
      setKirimSlip(null);
      setStatus({ type: "error", message: `Gagal menyiapkan slip ${data.namaKaryawan}: ${error.message}` });
    } finally {
      setIsSendingWa(false);
    }
  };

  // Cara 1: Bagikan file PDF lewat menu Bagikan perangkat (WhatsApp, PDF langsung terlampir)
  const bagikanPdfSlip = async () => {
    const k = kirimSlip;
    if (!k?.file) return;
    try {
      await navigator.share({ files: [k.file], title: `Slip Gaji ${k.data.namaKaryawan}`, text: k.pesan });
      await tandaiTerkirim(k.data, k.nomor, "bagikan-pdf");
      setStatus({ type: "success", message: `Slip ${k.data.namaKaryawan} sudah dibagikan.` });
      tutupKirimSlip();
    } catch (err) {
      if (err.name !== "AbortError") {
        setStatus({ type: "error", message: `Perangkat menolak membagikan PDF (${err.message}). Gunakan "Buka Chat WhatsApp".` });
      }
    }
  };

  // Cara 2: Buka chat WhatsApp karyawan dengan rincian slip lengkap (teks)
  const bukaChatSlip = async () => {
    const k = kirimSlip;
    if (!k) return;
    await tandaiTerkirim(k.data, k.nomor, "chat-wa");
    setStatus({ type: "success", message: `Chat WhatsApp ${k.data.namaKaryawan} dibuka. Tekan Kirim di WhatsApp.` });
    tutupKirimSlip();
  };

  // Antrean kirim semua: karyawan berikutnya yang belum dikirim
  const antreanKirim = dataRekapan.filter((d) => d.isSaved);
  const berikutnyaDikirim = antreanKirim.find((d) => !d.slipTerkirim);

  const handleKirimSemuaWA = () => {
    if (antreanKirim.length === 0) {
      alert("Belum ada rekapan gaji yang disimpan untuk periode ini.");
      return;
    }
    setIsAntreanOpen(true);
  };

  const handleCetakSemua = () => {
    const savedData = dataRekapan.filter((d) => d.isSaved);
    if (savedData.length === 0) {
      alert("Belum ada data gaji yang disimpan di bulan ini!");
      return;
    }
    setDataCetakList(savedData);
    setTimeout(() => window.print(), 500);
  };

  const formatRupiah = (angka) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(angka);
  const formatAngkaSaja = (angka) =>
    new Intl.NumberFormat("id-ID").format(angka);

  const totalGajiPokok = dataRekapan.reduce((acc, curr) => acc + (Number(curr.gajiPokok) || 0), 0);
  const totalTidakHadir = dataRekapan.reduce((acc, curr) => acc + (Number(curr.tidakHadir) || 0), 0);
  const totalKasbon = dataRekapan.reduce((acc, curr) => acc + (Number(curr.kasbonLama) || 0), 0);
  const totalTerlambat = dataRekapan.reduce((acc, curr) => acc + (Number(curr.dendaKostum) || 0), 0);
  const totalKasbonMakanan = dataRekapan.reduce((acc, curr) => acc + (Number(curr.kasbonMakanan) || 0), 0);
  const totalPotonganBulanan = dataRekapan.reduce((acc, curr) => acc + (Number(curr.potonganBulanan) || 0), 0);
  const totalPanjar = dataRekapan.reduce((acc, curr) => acc + (Number(curr.panjar) || 0), 0);
  const totalLembur = dataRekapan.reduce((acc, curr) => acc + (Number(curr.lembur) || 0), 0);
  const totalBonusVal = dataRekapan.reduce((acc, curr) => acc + (Number(curr.thr) || 0) + (Number(curr.homestay) || 0), 0);
  const totalPotonganKeseluruhan = dataRekapan.reduce((acc, curr) => acc + hitungPotongan(curr), 0);
  const totalNetGajiKeseluruhan = dataRekapan.reduce((acc, curr) => acc + hitungNetGaji(curr), 0);

  return (
    <div className={`w-full max-w-7xl mx-auto ${isCetakTabel ? "print:m-0 print:p-0" : "print:mx-0 print:px-0 print:pb-0"}`}>
      {/* ================================================================= */}
      {/* ================== BAGIAN UI WEB (TIDAK TERCETAK) ================== */}
      <div className="print:hidden">
        <PageHeader
          title="Rekapan & Slip Gaji"
          subtitle={`Kalkulasi gaji ${namaBulan[bulan - 1]} ${tahun} dan penerbitan slip`}
          icon={Calculator}
          actions={
            <>
              <select value={bulan} onChange={(e) => setBulan(Number(e.target.value))} className={`${selectKelas} shrink-0`} aria-label="Bulan">
                {namaBulan.map((nama, idx) => (
                  <option key={idx} value={idx + 1}>{nama}</option>
                ))}
              </select>
              <select value={tahun} onChange={(e) => setTahun(Number(e.target.value))} className={`${selectKelas} shrink-0`} aria-label="Tahun">
                {getDaftarTahun(tahun).map((thn) => (
                  <option key={thn} value={thn}>{thn}</option>
                ))}
              </select>
              <ActionChip icon={Send} variant="green" onClick={handleKirimSemuaWA} disabled={isSendingWa || loading}>
                Kirim Slip WA{antreanKirim.length > 0 ? ` ${antreanKirim.filter((d) => d.slipTerkirim).length}/${antreanKirim.length}` : ""}
              </ActionChip>
              <ActionChip
                icon={BookCheck}
                variant="primary"
                onClick={() => {
                  setTanggalPosting(tanggalHariIni());
                  setIsPostingModalOpen(true);
                }}
                disabled={loading}
              >
                Posting ke Jurnal{kandidatPosting.length > 0 ? ` (${kandidatPosting.length})` : ""}
              </ActionChip>
              <ActionChip icon={Printer} onClick={handleCetakSemua}>
                Cetak Semua Slip
              </ActionChip>
              <ActionChip
                icon={Printer}
                onClick={() => {
                  setIsCetakTabel(true);
                  setDataCetakList([]);
                  setTimeout(() => {
                    window.print();
                    setTimeout(() => setIsCetakTabel(false), 500);
                  }, 500);
                }}
              >
                Cetak Tabel
              </ActionChip>
              <ActionChip icon={PlusCircle} onClick={() => setIsManageItemModalOpen(true)}>
                Kelola Item Gaji
              </ActionChip>
            </>
          }
        />

        {status.message && (
          <div
            className={`p-4 rounded-lg mb-6 flex flex-wrap items-center gap-3 border ${
              status.type === "error"
                ? "bg-papua-red/10 border-papua-red/30 text-papua-red"
                : status.type === "warning"
                  ? "bg-amber-50 border-amber-300 text-amber-800"
                  : status.type === "info"
                    ? "bg-sky-50 border-sky-200 text-sky-800"
                    : "bg-papua-green/10 border-papua-green/30 text-papua-green"
            }`}
          >
            {status.type === "info" ? (
              <RefreshCw className="w-5 h-5 shrink-0 animate-spin" />
            ) : status.type === "error" || status.type === "warning" ? (
              <AlertTriangle className="w-5 h-5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            )}
            <span className="text-sm font-medium flex-1 min-w-[200px]">{status.message}</span>
            {status.aksi && (
              <a
                href={status.aksi.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold"
              >
                <ExternalLink className="w-3.5 h-3.5" /> {status.aksi.label}
              </a>
            )}
            {status.type !== "info" && (
              <button
                type="button"
                onClick={() => setStatus({ type: "", message: "" })}
                className="p-1 rounded hover:bg-black/5"
                aria-label="Tutup pesan"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {(() => {
          const tersimpan = dataRekapan.filter((d) => d.isSaved).length;
          const diposting = dataRekapan.filter((d) => d.jurnalGajiId).length;
          const terkirim = dataRekapan.filter((d) => d.slipTerkirim).length;
          return (
            <BentoGrid className="mb-4">
              <StatTile
                label="Total Gaji Bersih"
                value={formatRupiah(totalNetGajiKeseluruhan)}
                hint={`${dataRekapan.length} karyawan aktif · ${namaBulan[bulan - 1]} ${tahun}`}
                tone="primary"
                size="md"
                icon={Wallet}
                loading={loading}
              />
              <StatTile label="Gaji Pokok" value={formatRupiah(totalGajiPokok)} tone="soft" size="xs" loading={loading} />
              <StatTile label="Total Potongan" value={formatRupiah(totalPotonganKeseluruhan)} tone="redSoft" size="xs" icon={TrendingDown} loading={loading} />
              <Tile size="md" tone="soft">
                <p className="text-[11px] font-bold uppercase tracking-wider opacity-75 mb-3">Progres Bulan Ini</p>
                {[
                  { label: "Kalkulasi disimpan", n: tersimpan, warna: "bg-papua-accent" },
                  { label: "Diposting ke jurnal", n: diposting, warna: "bg-papua-green" },
                  { label: "Slip dikirim", n: terkirim, warna: "bg-green-600" },
                ].map((x) => (
                  <div key={x.label} className="mb-2 last:mb-0">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>{x.label}</span>
                      <span>{x.n}/{dataRekapan.length}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-papua-primary/10 overflow-hidden">
                      <div className={`h-full rounded-full ${x.warna}`} style={{ width: `${dataRekapan.length ? (x.n / dataRekapan.length) * 100 : 0}%` }} />
                    </div>
                  </div>
                ))}
              </Tile>

              {/* Kartu karyawan khusus HP */}
              <Tile size="full" padded={false} className="md:hidden">
                {loading ? (
                  <div className="flex justify-center p-10">
                    <RefreshCw className="w-6 h-6 text-papua-accent animate-spin" />
                  </div>
                ) : dataRekapan.length === 0 ? (
                  <p className="p-6 text-center text-sm text-papua-primary/60">Tidak ada data karyawan aktif.</p>
                ) : (
                  <ul className="divide-y divide-papua-primary/5">
                    {dataRekapan.map((data) => {
                      const netGaji = hitungNetGaji(data);
                      return (
                        <li key={data.idKaryawan} className="px-4 py-3.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate">{data.namaKaryawan}</p>
                              <p className="text-xs text-papua-primary/55">
                                {data.jabatan} · {data.hariHadir} hari hadir
                              </p>
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {!data.isSaved && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-papua-primary/5 text-papua-primary/50">BELUM DIHITUNG</span>}
                                {data.isSaved && !data.jurnalGajiId && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-papua-accent/25 text-papua-primary-dark">TERSIMPAN</span>}
                                {data.jurnalGajiId && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-papua-green text-white">DIPOSTING</span>}
                                {data.slipTerkirim && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-700">SLIP TERKIRIM</span>}
                                {Number(data.panjar) > 0 && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700">PANJAR {formatRupiah(data.panjar)}</span>}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-[10px] font-bold uppercase text-papua-primary/45">Gaji bersih</p>
                              <p className="text-base font-extrabold text-papua-green-dark whitespace-nowrap">{formatRupiah(netGaji)}</p>
                              <p className="text-[11px] text-papua-red whitespace-nowrap">− {formatRupiah(hitungPotongan(data))}</p>
                            </div>
                          </div>
                          <div className="mt-3 grid grid-cols-4 gap-1.5">
                            {data.jurnalGajiId ? (
                              <button onClick={() => handleBatalPosting(data)} className="col-span-1 flex flex-col items-center gap-0.5 rounded-xl bg-amber-50 border border-amber-200 py-2 text-[10px] font-bold text-amber-700">
                                <Undo2 className="w-4 h-4" /> Batal
                              </button>
                            ) : (
                              <button onClick={() => openModalKalkulator(data)} className="col-span-1 flex flex-col items-center gap-0.5 rounded-xl bg-papua-primary text-white py-2 text-[10px] font-bold">
                                <Calculator className="w-4 h-4" /> Hitung
                              </button>
                            )}
                            <button onClick={() => handlePreviewSlip(data)} disabled={!data.isSaved} className="flex flex-col items-center gap-0.5 rounded-xl border border-papua-primary/10 py-2 text-[10px] font-bold disabled:opacity-30">
                              <Eye className="w-4 h-4" /> Lihat
                            </button>
                            <button onClick={() => handleCetakSlip(data)} disabled={!data.isSaved} className="flex flex-col items-center gap-0.5 rounded-xl border border-papua-primary/10 py-2 text-[10px] font-bold disabled:opacity-30">
                              <Printer className="w-4 h-4" /> Cetak
                            </button>
                            <button
                              onClick={() => handleKirimWA(data)}
                              disabled={!data.isSaved || isSendingWa}
                              className={`flex flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] font-bold disabled:opacity-30 ${data.slipTerkirim ? "bg-green-600 text-white" : "bg-green-100 text-green-700 border border-green-300"}`}
                            >
                              {data.slipTerkirim ? <CheckCheck className="w-4 h-4" /> : <Send className="w-4 h-4" />} WA
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Tile>
            </BentoGrid>
          );
        })()}

        <div className="hidden md:block bg-white rounded-3xl border border-papua-primary/10 shadow-sm overflow-hidden">
          <div className="p-3.5 bg-gray-50 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-2">
              <span>Tabel Rekapan Gaji</span>
              <span className="bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                {dataRekapan.length} Karyawan
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-gray-800 text-white font-medium">
                <tr>
                  <th className="px-4 py-4 rounded-tl-xl">NAMA KARYAWAN</th>
                  <th className="px-4 py-4 text-center">ABSEN</th>
                  <th className="px-4 py-4 text-right">GAJI POKOK</th>
                  <th className="px-4 py-4 text-right text-red-300 uppercase">
                    {standardLabels.tidakHadir || "TIDAK HADIR"}
                  </th>
                  <th className="px-4 py-4 text-right text-red-300 uppercase">
                    {standardLabels.kasbonLama || "KASBON"}
                  </th>
                  <th className="px-4 py-4 text-right text-red-300 uppercase">
                    {standardLabels.dendaKostum || "TERLAMBAT"}
                  </th>
                  <th className="px-4 py-4 text-right text-red-300 uppercase">
                    {standardLabels.kasbonMakanan || "KASBON MAKANAN"}
                  </th>
                  <th className="px-4 py-4 text-right text-red-300 uppercase">
                    {standardLabels.potonganBulanan || "POTONGAN BULANAN"}
                  </th>
                  <th className="px-4 py-4 text-right text-amber-300 uppercase">
                    {standardLabels.panjar || "PANJAR"}
                  </th>
                  {customKomponen.filter((k) => k.tipe === "potongan").map((item) => (
                    <th key={item.id} className="px-4 py-4 text-right text-red-300 uppercase">
                      {item.nama}
                    </th>
                  ))}
                  <th className="px-4 py-4 text-right uppercase">
                    {standardLabels.lembur || "LEMBUR"}
                  </th>
                  <th className="px-4 py-4 text-right uppercase">
                    {standardLabels.thr || "BONUS"}
                  </th>
                  {customKomponen.filter((k) => k.tipe === "pemasukan").map((item) => (
                    <th key={item.id} className="px-4 py-4 text-right text-blue-300 uppercase">
                      {item.nama}
                    </th>
                  ))}
                  <th className="px-4 py-4 text-right text-red-300">
                    TOTAL POTONGAN
                  </th>
                  <th className="px-4 py-4 text-right font-bold text-green-300">
                    NET GAJI
                  </th>
                  <th className="px-4 py-4 text-center rounded-tr-xl">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={14 + customKomponen.length} className="px-6 py-12 text-center">
                      <RefreshCw className="w-6 h-6 text-papua-accent animate-spin mx-auto" />
                    </td>
                  </tr>
                ) : dataRekapan.length === 0 ? (
                  <tr>
                    <td
                      colSpan={14 + customKomponen.length}
                      className="px-6 py-8 text-center text-gray-500"
                    >
                      Tidak ada data karyawan aktif.
                    </td>
                  </tr>
                ) : (
                  dataRekapan.map((data) => {
                    const lemburVal = Number(data.lembur) || 0;
                    const bonusVal =
                      (Number(data.thr) || 0) + (Number(data.homestay) || 0);
                    const totalPotonganKhusus = hitungPotongan(data);
                    const netGaji = hitungNetGaji(data);
                    return (
                      <tr
                        key={data.idKaryawan}
                        className={`hover:bg-papua-accent/10 transition-colors ${data.isSaved ? "bg-papua-green/10" : ""}`}
                      >
                        <td className="px-4 py-4 font-bold text-papua-primary">
                          {data.namaKaryawan}
                          {data.isSaved && !data.jurnalGajiId && (
                            <span className="ml-2 inline-block px-2 py-0.5 bg-papua-green/20 text-papua-green text-[9px] rounded-full">
                              TERSIMPAN
                            </span>
                          )}
                          {data.jurnalGajiId && (
                            <span className="ml-2 inline-block px-2 py-0.5 bg-emerald-600 text-white text-[9px] rounded-full" title={`Diposting ${data.tanggalPosting || ""}`}>
                              DIPOSTING
                            </span>
                          )}
                          {data.jurnalGajiId &&
                            data.netGajiDiposting !== undefined &&
                            data.netGajiDiposting !== netGaji && (
                              <span
                                className="ml-1 inline-flex items-center gap-0.5 px-2 py-0.5 bg-amber-100 text-amber-700 text-[9px] rounded-full"
                                title={`Diposting ${formatRupiah(data.netGajiDiposting)}, sekarang ${formatRupiah(netGaji)} (gaji pokok/panjar berubah). Batalkan lalu posting ulang.`}
                              >
                                <AlertTriangle className="w-3 h-3" /> BERUBAH
                              </span>
                            )}
                        </td>
                        <td className="px-4 py-4 text-center font-medium text-gray-600">
                          {data.hariHadir} Hr
                        </td>
                        <td className="px-4 py-4 text-right text-gray-700">
                          {formatRupiah(data.gajiPokok)}
                        </td>
                        <td className="px-4 py-4 text-right text-papua-red">
                          {formatRupiah(Number(data.tidakHadir) || 0)}
                        </td>
                        <td className="px-4 py-4 text-right text-papua-red">
                          {formatRupiah(Number(data.kasbonLama) || 0)}
                        </td>
                        <td className="px-4 py-4 text-right text-papua-red">
                          {formatRupiah(Number(data.dendaKostum) || 0)}
                        </td>
                        <td className="px-4 py-4 text-right text-papua-red">
                          {formatRupiah(Number(data.kasbonMakanan) || 0)}
                        </td>
                        <td className="px-4 py-4 text-right text-papua-red">
                          {formatRupiah(Number(data.potonganBulanan) || 0)}
                        </td>
                        <td className="px-4 py-4 text-right text-amber-600 font-medium">
                          {formatRupiah(Number(data.panjar) || 0)}
                        </td>
                        {customKomponen.filter((k) => k.tipe === "potongan").map((item) => (
                          <td key={item.id} className="px-4 py-4 text-right text-papua-red font-medium">
                            {formatRupiah(Number(data.customItems?.[item.id]) || 0)}
                          </td>
                        ))}
                        <td className="px-4 py-4 text-right text-papua-primary">
                          {formatRupiah(lemburVal)}
                        </td>
                        <td className="px-4 py-4 text-right text-papua-primary">
                          {formatRupiah(bonusVal)}
                        </td>
                        {customKomponen.filter((k) => k.tipe === "pemasukan").map((item) => (
                          <td key={item.id} className="px-4 py-4 text-right text-blue-600 font-medium">
                            {formatRupiah(Number(data.customItems?.[item.id]) || 0)}
                          </td>
                        ))}
                        <td className="px-4 py-4 text-right text-papua-red">
                          {formatRupiah(totalPotonganKhusus)}
                        </td>
                        <td className="px-4 py-4 text-right font-bold text-papua-green text-sm">
                          {formatRupiah(netGaji)}
                        </td>
                        <td className="px-4 py-4 text-center flex items-center justify-center gap-2">
                          {data.jurnalGajiId ? (
                            <button
                              onClick={() => handleBatalPosting(data)}
                              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded text-xs font-bold transition-colors flex items-center gap-1 border border-amber-200"
                              title="Batalkan posting agar kalkulasi dapat diubah"
                            >
                              <Undo2 className="w-3 h-3" /> Batal Posting
                            </button>
                          ) : (
                            <button
                              onClick={() => openModalKalkulator(data)}
                              className="px-3 py-1.5 bg-blue-100 hover:bg-blue-200 text-papua-primary rounded text-xs font-bold transition-colors"
                            >
                              Kalkulasi
                            </button>
                          )}

                          <button
                            onClick={() => handlePreviewSlip(data)}
                            disabled={!data.isSaved}
                            className="px-3 py-1.5 bg-purple-100 hover:bg-purple-200 text-purple-700 rounded text-xs font-bold transition-colors disabled:opacity-30 flex items-center gap-1 border border-purple-200"
                            title="Preview Slip Gaji"
                          >
                            <Eye className="w-3 h-3" /> Preview
                          </button>

                          <button
                            onClick={() => handleCetakSlip(data)}
                            disabled={!data.isSaved}
                            className="px-3 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded text-xs font-bold transition-colors disabled:opacity-30 flex items-center gap-1 border border-gray-300"
                          >
                            <Printer className="w-3 h-3" /> Cetak
                          </button>

                          <button
                            onClick={() => handleKirimWA(data)}
                            disabled={!data.isSaved || isSendingWa}
                            className={`px-3 py-1.5 rounded text-xs font-bold transition-colors disabled:opacity-30 flex items-center gap-1 border ${data.slipTerkirim ? "bg-green-600 hover:bg-green-700 text-white border-green-700" : "bg-green-100 hover:bg-green-200 text-green-700 border-green-300"}`}
                            title={
                              data.slipTerkirim
                                ? `Dikirim ke ${data.slipTerkirim.nomor} pada ${new Date(data.slipTerkirim.waktu).toLocaleString("id-ID")}. Klik untuk kirim ulang.`
                                : data.noHp
                                  ? `Kirim slip ke ${data.noHp}`
                                  : "Nomor WA belum diisi"
                            }
                          >
                            {data.slipTerkirim ? <CheckCheck className="w-3 h-3" /> : <Send className="w-3 h-3" />}
                            {data.slipTerkirim ? "Terkirim" : "WA"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
                {!loading && dataRekapan.length > 0 && (
                  <tr className="bg-gray-800 text-white font-bold">
                    <td colSpan={2} className="px-4 py-4 text-center rounded-bl-xl">
                      TOTAL
                    </td>
                    <td className="px-4 py-4 text-right">
                      {formatRupiah(totalGajiPokok)}
                    </td>
                    <td className="px-4 py-4 text-right text-red-300">
                      {formatRupiah(totalTidakHadir)}
                    </td>
                    <td className="px-4 py-4 text-right text-red-300">
                      {formatRupiah(totalKasbon)}
                    </td>
                    <td className="px-4 py-4 text-right text-red-300">
                      {formatRupiah(totalTerlambat)}
                    </td>
                    <td className="px-4 py-4 text-right text-red-300">
                      {formatRupiah(totalKasbonMakanan)}
                    </td>
                    <td className="px-4 py-4 text-right text-red-300">
                      {formatRupiah(totalPotonganBulanan)}
                    </td>
                    <td className="px-4 py-4 text-right text-amber-300">
                      {formatRupiah(totalPanjar)}
                    </td>
                    {customKomponen.filter((k) => k.tipe === "potongan").map((item) => {
                      const tot = dataRekapan.reduce((acc, curr) => acc + (Number(curr.customItems?.[item.id]) || 0), 0);
                      return (
                        <td key={item.id} className="px-4 py-4 text-right text-red-300">
                          {formatRupiah(tot)}
                        </td>
                      );
                    })}
                    <td className="px-4 py-4 text-right text-blue-300">
                      {formatRupiah(totalLembur)}
                    </td>
                    <td className="px-4 py-4 text-right text-blue-300">
                      {formatRupiah(totalBonusVal)}
                    </td>
                    {customKomponen.filter((k) => k.tipe === "pemasukan").map((item) => {
                      const tot = dataRekapan.reduce((acc, curr) => acc + (Number(curr.customItems?.[item.id]) || 0), 0);
                      return (
                        <td key={item.id} className="px-4 py-4 text-right text-blue-300">
                          {formatRupiah(tot)}
                        </td>
                      );
                    })}
                    <td className="px-4 py-4 text-right text-red-300">
                      {formatRupiah(totalPotonganKeseluruhan)}
                    </td>
                    <td className="px-4 py-4 text-right text-green-300">
                      {formatRupiah(totalNetGajiKeseluruhan)}
                    </td>
                    <td className="px-4 py-4 rounded-br-xl"></td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* ====== CETAK TABEL REKAPAN - POTRET (HANYA TAMPIL SAAT PRINT) ====== */}
      {isCetakTabel && (
        <div className="hidden print:block font-sans text-black bg-white w-full cetak-tabel-potret">
          {/* Header Perusahaan */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', borderBottom: '3px solid #8f3d1b', paddingBottom: '8px' }}>
            <div style={{ flex: 1 }}>
              <h1 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '2px', fontFamily: 'serif' }}>{INFO_YAYASAN.nama}</h1>
              <p style={{ fontSize: '10px', marginBottom: '1px' }}>{INFO_YAYASAN.alamat}</p>
              <p style={{ fontSize: '10px' }}>{INFO_YAYASAN.kontak}</p>
            </div>
            <div style={{ width: '80px', display: 'flex', justifyContent: 'flex-end' }}>
              <img src="/logo.jpg" alt="logo" style={{ width: '70px' }} onError={(e) => { e.target.style.display = 'none'; }} />
            </div>
          </div>

          {/* Judul */}
          <div style={{ textAlign: 'center', marginBottom: '6px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 'bold', color: '#8f3d1b', textTransform: 'uppercase' }}>Rekapan Gaji Karyawan</h2>
            <p style={{ fontSize: '12px', fontWeight: 'bold', color: '#333' }}>Periode: {namaBulan[bulan - 1]} {tahun}</p>
          </div>

          {/* Tabel Rekapan Potret */}
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '8.5px', tableLayout: 'fixed' }}>
            <thead>
              <tr style={{ backgroundColor: '#8f3d1b', color: 'white' }}>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'center', width: '22px' }}>No</th>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'left' }}>Nama Karyawan</th>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'center', width: '30px' }}>Absen</th>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>Gaji Pokok</th>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>Lembur</th>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>Bonus</th>
                {customKomponen.filter((k) => k.tipe === "pemasukan").map((item) => (
                  <th key={item.id} style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>{item.nama}</th>
                ))}
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>Tdk Hadir</th>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>Kasbon</th>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>Terlambat</th>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>Ksb Mkn</th>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>Pot. Bln</th>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>Panjar</th>
                {customKomponen.filter((k) => k.tipe === "potongan").map((item) => (
                  <th key={item.id} style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>{item.nama}</th>
                ))}
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right', color: '#ffcccc' }}>Tot. Pot.</th>
                <th style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right', color: '#ccffcc' }}>Net Gaji</th>
              </tr>
            </thead>
            <tbody>
              {dataRekapan.map((data, idx) => {
                const lemburVal = Number(data.lembur) || 0;
                const bonusVal = (Number(data.thr) || 0) + (Number(data.homestay) || 0);
                const totalPotonganKhusus = hitungPotongan(data);
                const netGaji = hitungNetGaji(data);
                return (
                  <tr key={data.idKaryawan} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#faf6f3' }}>
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'center' }}>{idx + 1}</td>
                    <td style={{ border: '1px solid #ccc', padding: '3px', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{data.namaKaryawan}</td>
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'center' }}>{data.hariHadir}</td>
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right' }}>{formatAngkaSaja(data.gajiPokok)}</td>
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right' }}>{formatAngkaSaja(lemburVal)}</td>
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right' }}>{formatAngkaSaja(bonusVal)}</td>
                    {customKomponen.filter((k) => k.tipe === "pemasukan").map((item) => (
                      <td key={item.id} style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right' }}>{formatAngkaSaja(Number(data.customItems?.[item.id]) || 0)}</td>
                    ))}
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right', color: '#c62828' }}>{formatAngkaSaja(Number(data.tidakHadir) || 0)}</td>
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right', color: '#c62828' }}>{formatAngkaSaja(Number(data.kasbonLama) || 0)}</td>
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right', color: '#c62828' }}>{formatAngkaSaja(Number(data.dendaKostum) || 0)}</td>
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right', color: '#c62828' }}>{formatAngkaSaja(Number(data.kasbonMakanan) || 0)}</td>
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right', color: '#c62828' }}>{formatAngkaSaja(Number(data.potonganBulanan) || 0)}</td>
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right', color: '#c62828' }}>{formatAngkaSaja(Number(data.panjar) || 0)}</td>
                    {customKomponen.filter((k) => k.tipe === "potongan").map((item) => (
                      <td key={item.id} style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right', color: '#c62828' }}>{formatAngkaSaja(Number(data.customItems?.[item.id]) || 0)}</td>
                    ))}
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right', fontWeight: 'bold', color: '#c62828' }}>{formatAngkaSaja(totalPotonganKhusus)}</td>
                    <td style={{ border: '1px solid #ccc', padding: '3px', textAlign: 'right', fontWeight: 'bold', color: '#2e7d32' }}>{formatAngkaSaja(netGaji)}</td>
                  </tr>
                );
              })}
              {/* Baris TOTAL */}
              <tr style={{ backgroundColor: '#8f3d1b', color: 'white', fontWeight: 'bold' }}>
                <td colSpan={3} style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'center' }}>TOTAL</td>
                <td style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>{formatAngkaSaja(totalGajiPokok)}</td>
                <td style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>{formatAngkaSaja(totalLembur)}</td>
                <td style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>{formatAngkaSaja(totalBonusVal)}</td>
                {customKomponen.filter((k) => k.tipe === "pemasukan").map((item) => {
                  const tot = dataRekapan.reduce((acc, curr) => acc + (Number(curr.customItems?.[item.id]) || 0), 0);
                  return (
                    <td key={item.id} style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right' }}>{formatAngkaSaja(tot)}</td>
                  );
                })}
                <td style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right', color: '#ffcccc' }}>{formatAngkaSaja(totalTidakHadir)}</td>
                <td style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right', color: '#ffcccc' }}>{formatAngkaSaja(totalKasbon)}</td>
                <td style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right', color: '#ffcccc' }}>{formatAngkaSaja(totalTerlambat)}</td>
                <td style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right', color: '#ffcccc' }}>{formatAngkaSaja(totalKasbonMakanan)}</td>
                <td style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right', color: '#ffcccc' }}>{formatAngkaSaja(totalPotonganBulanan)}</td>
                <td style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right', color: '#ffcccc' }}>{formatAngkaSaja(totalPanjar)}</td>
                {customKomponen.filter((k) => k.tipe === "potongan").map((item) => {
                  const tot = dataRekapan.reduce((acc, curr) => acc + (Number(curr.customItems?.[item.id]) || 0), 0);
                  return (
                    <td key={item.id} style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right', color: '#ffcccc' }}>{formatAngkaSaja(tot)}</td>
                  );
                })}
                <td style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right', color: '#ffcccc' }}>{formatAngkaSaja(totalPotonganKeseluruhan)}</td>
                <td style={{ border: '1px solid #8f3d1b', padding: '4px 3px', textAlign: 'right', color: '#ccffcc' }}>{formatAngkaSaja(totalNetGajiKeseluruhan)}</td>
              </tr>
            </tbody>
          </table>

          {/* Ringkasan Total */}
          <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'flex-end' }}>
            <div style={{ border: '2px solid #8f3d1b', padding: '8px 16px', textAlign: 'right', minWidth: '280px' }}>
              <div style={{ fontSize: '10px', color: '#666', marginBottom: '2px' }}>Total Pengeluaran Gaji Periode {namaBulan[bulan - 1]} {tahun}</div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#8f3d1b' }}>Rp{formatAngkaSaja(totalNetGajiKeseluruhan)}</div>
            </div>
          </div>

          {/* Tanda Tangan */}
          <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'space-between', fontSize: '10px' }}>
            <div style={{ textAlign: 'center', width: '180px' }}>
              <p>Dibuat oleh,</p>
              <div style={{ height: '50px' }}></div>
              <p style={{ borderTop: '1px solid #333', paddingTop: '4px', fontWeight: 'bold' }}>Admin Keuangan</p>
            </div>
            <div style={{ textAlign: 'center', width: '180px' }}>
              <p>Mengetahui,</p>
              <div style={{ height: '50px' }}></div>
              <p style={{ borderTop: '1px solid #333', paddingTop: '4px', fontWeight: 'bold' }}>Pimpinan</p>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && activeKaryawan && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setIsModalOpen(false)}
          />
          <form
            onSubmit={handleSimpanRekapan}
            className="relative bg-white rounded-t-3xl sm:rounded-2xl w-full pb-[env(safe-area-inset-bottom)] sm:pb-0 max-w-2xl shadow-2xl z-10 overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-papua-primary to-gray-900 px-6 py-4 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/20 rounded-lg">
                  <Calculator className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Kalkulasi Gaji
                  </h3>
                  <p className="text-white/80 text-xs font-medium">{activeKaryawan.namaKaryawan} - {activeKaryawan.jabatan}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-white/70 hover:text-white hover:bg-white/20 p-2 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">

                {/* PEMASUKAN SECTION */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-2">
                    <TrendingUp className="w-4 h-4 text-papua-green" />
                    <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Pemasukan</h4>
                  </div>

                  <div className="space-y-4">
                    <label className="block text-sm">
                      <div className="text-xs font-bold text-gray-600 mb-1">Gaji Pokok (Buku Induk)</div>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 font-semibold text-sm pointer-events-none">Rp</span>
                        <input
                          type="text"
                          value={new Intl.NumberFormat("id-ID").format(activeKaryawan.gajiPokok || 0)}
                          className="pl-9 w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-100 text-gray-700 outline-none cursor-not-allowed font-bold"
                          readOnly
                          title="Gaji Pokok tersinkronisasi otomatis dari Buku Induk Karyawan"
                        />
                      </div>
                      <div className="text-[10px] text-emerald-600 font-medium mt-1">✓ Sinkron otomatis dari Buku Induk Karyawan</div>
                    </label>

                    <label className="block text-sm">
                      <div className="text-xs font-bold text-gray-600 mb-1">Hari Hadir (Hari)</div>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Clock className="w-4 h-4 text-gray-400" />
                        </div>
                        <input
                          name="hariHadir"
                          type="number"
                          value={activeKaryawan.hariHadir || 0}
                          onChange={handleInputChange}
                          className="pl-9 w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-papua-primary transition-all font-medium"
                        />
                      </div>
                      <div className="text-[10px] text-gray-400 mt-1">Potongan otomatis jika &lt; 28 hari</div>
                    </label>

                    <label className="block text-sm">
                      <div className="text-xs font-bold text-gray-600 mb-1">{standardLabels.lembur || "Lembur"} (Rp)</div>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 font-medium text-sm pointer-events-none">Rp</span>
                        <input
                          name="lembur"
                          type="number"
                          value={activeKaryawan.lembur || 0}
                          onChange={handleInputChange}
                          className="pl-9 w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-papua-primary transition-all font-medium"
                        />
                      </div>
                    </label>

                    <label className="block text-sm">
                      <div className="text-xs font-bold text-gray-600 mb-1">{standardLabels.thr || "Bonus THR"} (Rp)</div>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 font-medium text-sm pointer-events-none">Rp</span>
                        <input
                          name="thr"
                          type="number"
                          value={activeKaryawan.thr || 0}
                          onChange={handleInputChange}
                          className="pl-9 w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-papua-primary transition-all font-medium"
                        />
                      </div>
                    </label>

                    <label className="block text-sm">
                      <div className="text-xs font-bold text-gray-600 mb-1">{standardLabels.homestay || "Bonus Homestay"} (Rp)</div>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 font-medium text-sm pointer-events-none">Rp</span>
                        <input
                          name="homestay"
                          type="number"
                          value={activeKaryawan.homestay || 0}
                          onChange={handleInputChange}
                          className="pl-9 w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-papua-primary transition-all font-medium"
                        />
                      </div>
                    </label>

                    {/* DYNAMIC CUSTOM PEMASUKAN ITEMS */}
                    {customKomponen.filter((k) => k.tipe === "pemasukan").map((item) => (
                      <label key={item.id} className="block text-sm">
                        <div className="text-xs font-bold text-emerald-700 mb-1">{item.nama} (Rp)</div>
                        <div className="relative">
                          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-emerald-600 font-medium text-sm pointer-events-none">Rp</span>
                          <input
                            type="number"
                            value={activeKaryawan.customItems?.[item.id] || 0}
                            onChange={(e) => handleCustomItemChange(item.id, e.target.value)}
                            className="pl-9 w-full border border-emerald-200 rounded-xl px-4 py-2.5 text-sm bg-emerald-50/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 transition-all font-medium"
                          />
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* POTONGAN SECTION */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-2">
                    <TrendingDown className="w-4 h-4 text-papua-red" />
                    <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Potongan</h4>
                  </div>

                  <div className="space-y-4">
                    <label className="block text-sm">
                      <div className="text-xs font-bold text-gray-600 mb-1">{standardLabels.tidakHadir || "Tidak Hadir"} (Rp)</div>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 font-medium text-sm pointer-events-none">Rp</span>
                        <input
                          name="tidakHadir"
                          type="number"
                          value={activeKaryawan.tidakHadir || 0}
                          onChange={handleInputChange}
                          className="pl-9 w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-papua-primary transition-all font-medium"
                        />
                      </div>
                    </label>

                    <label className="block text-sm">
                      <div className="text-xs font-bold text-gray-600 mb-1">{standardLabels.kasbonLama || "Kasbon"} (Rp)</div>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 font-medium text-sm pointer-events-none">Rp</span>
                        <input
                          name="kasbonLama"
                          type="number"
                          value={activeKaryawan.kasbonLama || 0}
                          onChange={handleInputChange}
                          className="pl-9 w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-papua-primary transition-all font-medium"
                        />
                      </div>
                    </label>

                    <label className="block text-sm">
                      <div className="text-xs font-bold text-gray-600 mb-1">{standardLabels.dendaKostum || "Terlambat / Kostum"} (Rp)</div>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 font-medium text-sm pointer-events-none">Rp</span>
                        <input
                          name="dendaKostum"
                          type="number"
                          value={activeKaryawan.dendaKostum || 0}
                          onChange={handleInputChange}
                          className="pl-9 w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-papua-primary transition-all font-medium"
                        />
                      </div>
                    </label>

                    <label className="block text-sm">
                      <div className="text-xs font-bold text-gray-600 mb-1">{standardLabels.kasbonMakanan || "Kasbon Makanan"} (Rp)</div>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 font-medium text-sm pointer-events-none">Rp</span>
                        <input
                          name="kasbonMakanan"
                          type="number"
                          value={activeKaryawan.kasbonMakanan || 0}
                          onChange={handleInputChange}
                          className="pl-9 w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-papua-primary transition-all font-medium"
                        />
                      </div>
                    </label>

                    <label className="block text-sm">
                      <div className="text-xs font-bold text-gray-600 mb-1">{standardLabels.potonganBulanan || "Potongan Bulanan"} (Rp)</div>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 font-medium text-sm pointer-events-none">Rp</span>
                        <input
                          name="potonganBulanan"
                          type="number"
                          value={activeKaryawan.potonganBulanan || 0}
                          onChange={handleInputChange}
                          className="pl-9 w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-papua-primary transition-all font-medium"
                        />
                      </div>
                    </label>

                    <label className="block text-sm">
                      <div className="text-xs font-bold text-gray-600 mb-1">{standardLabels.panjar || "Panjar"} (Rp)</div>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 font-medium text-sm pointer-events-none">Rp</span>
                        <input
                          name="panjar"
                          type="number"
                          value={activeKaryawan.panjar || 0}
                          onChange={handleInputChange}
                          className="pl-9 w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-100 text-gray-500 outline-none cursor-not-allowed font-medium"
                          readOnly
                          title="Panjar dihitung otomatis dari data Panjar"
                        />
                      </div>
                    </label>

                    {/* DYNAMIC CUSTOM POTONGAN ITEMS */}
                    {customKomponen.filter((k) => k.tipe === "potongan").map((item) => (
                      <label key={item.id} className="block text-sm">
                        <div className="text-xs font-bold text-red-700 mb-1">{item.nama} (Rp)</div>
                        <div className="relative">
                          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-red-600 font-medium text-sm pointer-events-none">Rp</span>
                          <input
                            type="number"
                            value={activeKaryawan.customItems?.[item.id] || 0}
                            onChange={(e) => handleCustomItemChange(item.id, e.target.value)}
                            className="pl-9 w-full border border-red-200 rounded-xl px-4 py-2.5 text-sm bg-red-50/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-600 transition-all font-medium"
                          />
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* CATATAN SECTION */}
              <div className="space-y-4 pt-2">
                <label className="block text-sm">
                  <div className="text-xs font-bold text-gray-600 mb-1">Catatan (opsional)</div>
                  <textarea
                    name="catatan"
                    value={activeKaryawan.catatan || ""}
                    onChange={handleInputChange}
                    placeholder="Contoh: Pembayaran kasbon bulan lalu"
                    rows={2}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-papua-primary transition-all font-medium resize-none"
                  />
                </label>
              </div>

              {/* NET GAJI PREVIEW */}
              <div className="bg-gradient-to-r from-papua-green/10 to-transparent rounded-xl p-5 flex items-center justify-between border border-papua-green/20">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-papua-green/20 rounded-xl">
                    <Wallet className="w-6 h-6 text-papua-green" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-800">Net Gaji (Preview)</h4>
                    <p className="text-xs font-medium text-gray-500 mt-0.5">Total penerimaan bersih karyawan</p>
                  </div>
                </div>
                <div className="text-2xl font-black text-papua-green tracking-tight">
                  {formatRupiah(hitungNetGaji(activeKaryawan))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-5 border-t border-gray-100 bg-gray-50/80 flex justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 hover:border-gray-300 text-gray-700 rounded-xl text-sm font-bold transition-all shadow-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-papua-primary hover:bg-gray-800 text-white rounded-xl text-sm font-bold transition-all shadow-sm flex items-center gap-2 hover:-translate-y-0.5"
              >
                <Save className="w-4 h-4" /> Simpan Kalkulasi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL POSTING GAJI KE JURNAL */}
      {isPostingModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !isPosting && setIsPostingModalOpen(false)} />
          <div className="relative bg-white rounded-t-3xl sm:rounded-2xl w-full pb-[env(safe-area-inset-bottom)] sm:pb-0 max-w-lg shadow-2xl z-10 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-gradient-to-r from-emerald-700 to-emerald-900 px-6 py-4 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-white">Posting Gaji ke Jurnal</h3>
                <p className="text-white/80 text-xs">Periode {namaBulan[bulan - 1]} {tahun}</p>
              </div>
              <button type="button" onClick={() => setIsPostingModalOpen(false)} disabled={isPosting} className="text-white/70 hover:text-white p-2 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <p className="text-gray-600">
                Setiap karyawan dibuatkan satu jurnal: <b>Debit Biaya Gaji Karyawan</b> / <b>Kredit KAS</b> sebesar gaji bersih
                (sudah dipotong panjar &amp; potongan lain).
              </p>
              <label className="block">
                <span className="text-xs font-bold text-gray-600 uppercase">Tanggal Pembayaran</span>
                <input
                  type="date"
                  value={tanggalPosting}
                  onChange={(e) => setTanggalPosting(e.target.value)}
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </label>

              {kandidatPosting.length > 0 ? (
                <div className="border border-gray-200 rounded-lg divide-y divide-gray-100">
                  {kandidatPosting.map((d) => (
                    <div key={d.idKaryawan} className="flex justify-between px-3 py-2">
                      <span className="font-medium text-gray-700">{d.namaKaryawan}</span>
                      <span className="font-bold text-papua-primary">{formatRupiah(hitungNetGaji(d))}</span>
                    </div>
                  ))}
                  <div className="flex justify-between px-3 py-2 bg-gray-50 font-bold">
                    <span>Total kas keluar</span>
                    <span className="text-emerald-700">{formatRupiah(totalKandidatPosting)}</span>
                  </div>
                </div>
              ) : (
                <p className="p-4 bg-gray-50 rounded-lg text-gray-500 text-center">
                  Tidak ada gaji yang siap diposting. Simpan kalkulasi gaji terlebih dahulu.
                </p>
              )}

              {jumlahBelumDisimpan > 0 && (
                <p className="flex gap-2 p-3 rounded-lg bg-sky-50 text-sky-800 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {jumlahBelumDisimpan} karyawan belum disimpan kalkulasinya sehingga tidak ikut diposting.
                </p>
              )}
              {panjarBelumTerjurnal.jumlah > 0 && (
                <p className="flex gap-2 p-3 rounded-lg bg-amber-50 text-amber-800 text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Ada {panjarBelumTerjurnal.jumlah} panjar bulan ini ({formatRupiah(panjarBelumTerjurnal.total)}) yang belum
                  tercatat di Jurnal Umum. Karena gaji yang diposting sudah dipotong panjar, catat panjar tersebut sebagai
                  kas keluar agar saldo KAS tetap benar.
                </p>
              )}
            </div>
            <div className="p-5 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
              <button type="button" onClick={() => setIsPostingModalOpen(false)} disabled={isPosting} className="px-5 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-bold">
                Batal
              </button>
              <button
                type="button"
                onClick={handlePostingGaji}
                disabled={isPosting || kandidatPosting.length === 0 || !tanggalPosting}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold flex items-center gap-2 disabled:opacity-50"
              >
                <BookCheck className="w-4 h-4" /> {isPosting ? "Memposting..." : `Posting ${kandidatPosting.length} Gaji`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ANTREAN KIRIM SLIP */}
      {isAntreanOpen && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsAntreanOpen(false)} />
          <div className="relative bg-white rounded-t-3xl sm:rounded-2xl w-full pb-[env(safe-area-inset-bottom)] sm:pb-0 max-w-lg shadow-2xl z-10 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-gradient-to-r from-green-700 to-green-900 px-6 py-4 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-white">Kirim Slip via WhatsApp</h3>
                <p className="text-white/80 text-xs">
                  {namaBulan[bulan - 1]} {tahun} · {antreanKirim.filter((d) => d.slipTerkirim).length} dari {antreanKirim.length} sudah dikirim
                </p>
              </div>
              <button type="button" onClick={() => setIsAntreanOpen(false)} className="text-white/70 hover:text-white p-2 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-gray-100">
              {antreanKirim.map((d) => (
                <div key={d.idKaryawan} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-papua-primary truncate">{d.namaKaryawan}</p>
                    <p className="text-xs text-gray-500">
                      {d.noHp || <span className="text-amber-600">Nomor WA belum diisi</span>} · {formatRupiah(hitungNetGaji(d))}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleKirimWA(d)}
                    disabled={isSendingWa}
                    className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border disabled:opacity-40 ${d.slipTerkirim ? "bg-white text-green-700 border-green-300" : "bg-green-600 text-white border-green-700 hover:bg-green-700"}`}
                  >
                    {d.slipTerkirim ? <CheckCheck className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                    {d.slipTerkirim ? "Kirim Ulang" : "Kirim"}
                  </button>
                </div>
              ))}
              {dataRekapan.length > antreanKirim.length && (
                <p className="pt-3 text-xs text-gray-500">
                  {dataRekapan.length - antreanKirim.length} karyawan belum disimpan kalkulasinya sehingga belum bisa dikirim.
                </p>
              )}
            </div>
            <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end">
              <button
                type="button"
                onClick={() => berikutnyaDikirim && handleKirimWA(berikutnyaDikirim)}
                disabled={!berikutnyaDikirim || isSendingWa}
                className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-bold flex items-center gap-2 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {berikutnyaDikirim ? `Kirim Berikutnya: ${berikutnyaDikirim.namaKaryawan}` : "Semua slip sudah dikirim"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KIRIM SATU SLIP */}
      {kirimSlip && (
        <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !kirimSlip.menyiapkan && tutupKirimSlip()} />
          <div className="relative bg-white rounded-t-3xl sm:rounded-2xl w-full pb-[env(safe-area-inset-bottom)] sm:pb-0 max-w-md shadow-2xl z-10 overflow-hidden">
            <div className="px-6 pt-5 pb-3 flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold text-papua-primary">Kirim Slip ke {kirimSlip.data.namaKaryawan}</h3>
                <p className="text-xs text-gray-500">WhatsApp +{kirimSlip.nomor} · {periodeTeks(kirimSlip.data)}</p>
              </div>
              <button type="button" onClick={tutupKirimSlip} disabled={kirimSlip.menyiapkan} className="text-gray-400 hover:text-gray-700 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {kirimSlip.menyiapkan ? (
              <div className="px-6 pb-8 pt-4 flex flex-col items-center gap-3 text-sm text-gray-600">
                <RefreshCw className="w-7 h-7 text-green-600 animate-spin" />
                Menyiapkan PDF slip gaji...
              </div>
            ) : (
              <div className="px-6 pb-6 space-y-3">
                {kirimSlip.bisaBagikan && (
                  <button
                    type="button"
                    onClick={bagikanPdfSlip}
                    className="w-full flex items-center gap-3 p-3 rounded-xl bg-green-600 hover:bg-green-700 text-white text-left"
                  >
                    <Smartphone className="w-6 h-6 shrink-0" />
                    <span>
                      <span className="block font-bold text-sm">Bagikan PDF ke WhatsApp</span>
                      <span className="block text-xs text-white/80">Pilih WhatsApp lalu nama karyawan. PDF langsung terlampir.</span>
                    </span>
                  </button>
                )}
                <a
                  href={kirimSlip.urlChat}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={bukaChatSlip}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl text-left ${kirimSlip.bisaBagikan ? "bg-white border border-green-300 text-green-800 hover:bg-green-50" : "bg-green-600 hover:bg-green-700 text-white"}`}
                >
                  <Send className="w-6 h-6 shrink-0" />
                  <span>
                    <span className="block font-bold text-sm">Buka Chat WhatsApp {kirimSlip.data.namaKaryawan}</span>
                    <span className={`block text-xs ${kirimSlip.bisaBagikan ? "text-green-700/80" : "text-white/80"}`}>
                      Rincian slip lengkap sudah terisi. Tinggal tekan Kirim.
                    </span>
                  </span>
                </a>
                <a
                  href={kirimSlip.urlPdf}
                  download={kirimSlip.fileName}
                  className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-medium"
                >
                  <Printer className="w-4 h-4" /> Unduh PDF Slip ({kirimSlip.fileName})
                </a>
                <details className="rounded-xl border border-gray-200 bg-gray-50">
                  <summary className="cursor-pointer px-3 py-2 text-xs font-bold text-gray-600">Pratinjau pesan WhatsApp</summary>
                  <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap px-3 pb-3 text-[11px] leading-snug text-gray-700 font-mono">
                    {kirimSlip.pesanChat}
                  </pre>
                </details>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  Tidak perlu bot atau server: pengiriman memakai WhatsApp di HP/laptop ini. Untuk melampirkan PDF
                  di laptop, unduh PDF lalu seret ke chat WhatsApp.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {isPreviewModalOpen && previewData && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm print:hidden">
          <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] relative">
            <div className="bg-gray-800 px-6 py-4 flex justify-between items-center shrink-0">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Eye className="w-5 h-5 text-purple-300" /> Preview Slip Gaji
              </h3>
              <button
                onClick={() => setIsPreviewModalOpen(false)}
                className="text-white/70 hover:text-white hover:bg-white/20 p-2 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 sm:p-8 overflow-y-auto bg-gray-100 flex justify-center">
              <div className="bg-white p-4 sm:p-8 shadow-sm border border-gray-200 w-full max-w-[210mm] min-h-max sm:min-h-[297mm] text-black text-xs sm:text-sm">
                {(() => {
                  const cetakData = previewData;
                  const { incomeList, deductionList, totalPenghasilan, totalPotongan, netGajiCetak, maxRows } = getSlipLists(cetakData);

                  const strCalculationDate = tanggalSlip(cetakData.tanggalKalkulasi);
                  const strNomorSlip = nomorSlip(cetakData.periodeBulan || bulan, cetakData.periodeTahun || tahun, urutanSlip(cetakData));

                  return (
                    <div className="w-full pt-3 pb-6 px-4 font-sans text-black">
                      {/* Header Logo & Perusahaan */}
                      <div className="flex items-center justify-between mb-5 border-b-4 border-[#8f3d1b] pb-4">
                        <div className="flex-1">
                          <h1 className="text-xl sm:text-2xl font-black mb-1 text-[#8f3d1b] tracking-wider">{INFO_YAYASAN.nama}</h1>
                          <p className="text-xs sm:text-sm font-semibold mb-0.5 text-gray-800">{INFO_YAYASAN.alamat}</p>
                          <p className="text-xs sm:text-sm font-semibold text-gray-800">{INFO_YAYASAN.kontak}</p>
                        </div>
                        <div className="w-28 sm:w-36 flex justify-end">
                          <img
                            src="/logo.jpg"
                            alt="logo"
                            className="w-24 sm:w-32 object-contain"
                            onError={(e) => {
                              e.target.style.display = "none";
                            }}
                          />
                        </div>
                      </div>

                      {/* Judul Slip */}
                      <div className="text-center mb-6">
                        <h2 className="text-xl sm:text-2xl font-extrabold text-[#8f3d1b] tracking-wide underline underline-offset-4 decoration-[#8f3d1b]">SLIP GAJI KARYAWAN</h2>
                      </div>

                      {/* Periode & Nomor */}
                      <div className="flex justify-between mb-6 text-xs sm:text-sm font-bold border-b border-gray-200 pb-2">
                        <div className="flex gap-2">
                          <span className="w-20 sm:w-24 text-gray-700">Periode</span>
                          <span>: {namaBulan[cetakData.periodeBulan - 1] || namaBulan[bulan - 1]} {cetakData.periodeTahun || tahun}</span>
                        </div>
                        <div className="flex gap-2">
                          <span className="w-24 sm:w-32 text-right text-gray-700">No. Slip Gaji</span>
                          <span>: {strNomorSlip}</span>
                        </div>
                      </div>

                      {/* Data Karyawan */}
                      <div className="mb-6 text-xs sm:text-sm">
                        <div className="bg-[#8f3d1b] text-white font-extrabold px-4 py-1.5 inline-block mb-3 rounded-r-md shadow-sm w-64 sm:w-72 tracking-wide">
                          DATA KARYAWAN
                        </div>
                        <table className="w-full font-bold text-xs sm:text-sm">
                          <tbody>
                            <tr>
                              <td className="w-28 sm:w-36 py-1 text-gray-700">Nama Karyawan</td>
                              <td className="w-4">:</td>
                              <td className="text-black font-extrabold text-sm sm:text-base">{cetakData.namaKaryawan || "-"}</td>
                            </tr>
                            <tr>
                              <td className="py-1 text-gray-700">Jabatan</td>
                              <td>:</td>
                              <td className="text-black">{cetakData.jabatan || "KARYAWAN"}</td>
                            </tr>
                            <tr>
                              <td className="py-1 text-gray-700">Rekening Bank</td>
                              <td>:</td>
                              <td className="text-black font-medium">{cetakData.rekeningBank || "-"}</td>
                            </tr>
                            <tr>
                              <td className="py-1 text-gray-700">Keterangan Absen</td>
                              <td>:</td>
                              <td className="text-black">{cetakData.hariHadir} Hari Hadir</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {/* Tabel Rincian Penghasilan & Potongan */}
                      <div className="flex flex-col sm:flex-row gap-5 sm:gap-6 mb-6 text-xs sm:text-sm">
                        <div className="flex-1">
                          <table className="w-full border-collapse border-2 border-[#8f3d1b]">
                            <thead>
                              <tr className="bg-[#8f3d1b] text-white">
                                <th className="border border-[#8f3d1b] px-3 py-2 text-left font-extrabold">RINCIAN PENGHASILAN</th>
                                <th className="border border-[#8f3d1b] px-3 py-2 text-center w-28 sm:w-32 font-extrabold">JUMLAH</th>
                              </tr>
                            </thead>
                            <tbody>
                              {Array.from({ length: maxRows }).map((_, i) => {
                                const item = incomeList[i];
                                return (
                                  <tr key={i} className="hover:bg-amber-50/30">
                                    <td className="border border-[#8f3d1b] px-3 py-2 font-medium">
                                      {item ? item.label : <span className="text-transparent">{i + 1}.</span>}
                                    </td>
                                    <td className="border border-[#8f3d1b] px-3 py-2 text-right font-semibold">
                                      {item ? formatAngkaSaja(item.value) : <span className="text-transparent">0</span>}
                                    </td>
                                  </tr>
                                );
                              })}
                              <tr className="font-extrabold bg-amber-100/60 text-black">
                                <td className="border border-[#8f3d1b] px-3 py-2.5">TOTAL PENGHASILAN</td>
                                <td className="border border-[#8f3d1b] px-3 py-2.5 text-right text-[#8f3d1b] text-sm sm:text-base">Rp{formatAngkaSaja(totalPenghasilan)}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        <div className="flex-1">
                          <table className="w-full border-collapse border-2 border-[#8f3d1b]">
                            <thead>
                              <tr className="bg-[#8f3d1b] text-white">
                                <th className="border border-[#8f3d1b] px-3 py-2 text-left font-extrabold">POTONGAN</th>
                                <th className="border border-[#8f3d1b] px-3 py-2 text-center w-28 sm:w-32 font-extrabold">JUMLAH</th>
                              </tr>
                            </thead>
                            <tbody>
                              {Array.from({ length: maxRows }).map((_, i) => {
                                const item = deductionList[i];
                                return (
                                  <tr key={i} className="hover:bg-amber-50/30">
                                    <td className="border border-[#8f3d1b] px-3 py-2 font-medium">
                                      {item ? item.label : <span className="text-transparent">{i + 1}.</span>}
                                    </td>
                                    <td className="border border-[#8f3d1b] px-3 py-2 text-right font-semibold">
                                      {item ? formatAngkaSaja(item.value) : <span className="text-transparent">0</span>}
                                    </td>
                                  </tr>
                                );
                              })}
                              <tr className="font-extrabold bg-amber-100/60 text-black">
                                <td className="border border-[#8f3d1b] px-3 py-2.5">TOTAL POTONGAN</td>
                                <td className="border border-[#8f3d1b] px-3 py-2.5 text-right text-red-700 text-sm sm:text-base">Rp{formatAngkaSaja(totalPotongan)}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Total Diterima */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-5 text-sm sm:text-base font-extrabold gap-2">
                        <div className="text-[#8f3d1b] uppercase tracking-wider">TOTAL DITERIMA (THP)</div>
                        <div className="border-2 border-[#8f3d1b] bg-amber-50/50 px-5 py-2.5 w-full sm:w-72 text-right text-[#8f3d1b] text-base sm:text-lg font-black rounded-sm shadow-sm">
                          Rp{formatAngkaSaja(netGajiCetak)}
                        </div>
                      </div>

                      {/* Terbilang */}
                      <div className="mb-6 text-xs sm:text-sm flex flex-col sm:flex-row font-bold bg-gray-50 border border-gray-200 p-3 rounded-lg gap-1 sm:gap-0">
                        <span className="sm:mr-2 text-gray-700 shrink-0">Terbilang:</span>
                        <span className="flex-1 italic text-gray-900 font-extrabold capitalize">( {terbilang(netGajiCetak)} Rupiah )</span>
                      </div>

                      {/* Tanda Tangan & Catatan */}
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end text-xs sm:text-sm mb-4 gap-6">
                        <div className="font-bold text-gray-700">
                          <span>Catatan :</span>
                          <p className="font-normal whitespace-pre-wrap text-gray-600 mt-1 max-w-xs">{cetakData.catatan || "-"}</p>
                        </div>
                        <div className="text-center w-full sm:w-64">
                          <p className="font-bold">{INFO_YAYASAN.kota}, {strCalculationDate}</p>
                          <p className="text-xs text-gray-500 font-medium mb-12">{INFO_YAYASAN.penandatangan}</p>
                          <div className="border-b border-gray-800 w-48 mx-auto"></div>
                          <p className="text-xs font-bold mt-1 text-gray-700">{INFO_YAYASAN.namaPenandatangan}</p>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
            {/* Footer Action Preview */}
            <div className="p-4 border-t border-gray-200 bg-gray-50 flex flex-wrap justify-end gap-3 shrink-0">
              <button
                onClick={() => setIsPreviewModalOpen(false)}
                className="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 rounded-xl text-xs font-bold transition-all shadow-sm"
              >
                Tutup
              </button>
              <button
                onClick={() => handleCetakSlip(previewData)}
                className="px-4 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> Cetak Slip
              </button>
              <button
                onClick={() => handleKirimWA(previewData)}
                disabled={isSendingWa}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" /> {isSendingWa ? "Menyiapkan..." : "Kirim via WA"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CETAK AREA (print only) */}
      <div className="hidden print:block font-sans text-black bg-white w-full">
        {dataCetakList.map((cetakData, idx) => {
          const { incomeList, deductionList, totalPenghasilan, totalPotongan, netGajiCetak, maxRows } = getSlipLists(cetakData);

          const strCalculationDate = tanggalSlip(cetakData.tanggalKalkulasi);
          const strNomorSlip = nomorSlip(cetakData.periodeBulan || bulan, cetakData.periodeTahun || tahun, urutanSlip(cetakData));

          return (
            <div key={idx} className="slip-container w-[794px] min-h-[1123px] p-8 mx-auto box-border font-sans text-black bg-white flex flex-col justify-between">
              {/* Header Kop Surat */}
              <div className="flex items-center justify-between mb-5 border-b-4 border-[#8f3d1b] pb-4">
                <div className="flex-1">
                  <h1 className="text-2xl font-black mb-1 text-[#8f3d1b] tracking-wider">{INFO_YAYASAN.nama}</h1>
                  <p className="text-sm font-semibold mb-0.5 text-gray-800">{INFO_YAYASAN.alamat}</p>
                  <p className="text-sm font-semibold text-gray-800">{INFO_YAYASAN.kontak}</p>
                </div>
                <div className="w-36 flex justify-end">
                  <img
                    src="/logo.jpg"
                    alt="logo"
                    className="w-32 object-contain"
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                </div>
              </div>

              {/* Title */}
              <div className="text-center mb-6">
                <h2 className="text-2xl font-extrabold text-[#8f3d1b] tracking-wide underline underline-offset-4 decoration-[#8f3d1b]">SLIP GAJI KARYAWAN</h2>
              </div>

              {/* Info Periode & No. Slip */}
              <div className="flex justify-between mb-6 text-sm font-bold border-b border-gray-200 pb-2">
                <div className="flex gap-2">
                  <span className="w-24 text-gray-700">Periode</span>
                  <span>: {namaBulan[cetakData.periodeBulan - 1] || namaBulan[bulan - 1]} {cetakData.periodeTahun || tahun}</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-32 text-right text-gray-700">No. Slip Gaji</span>
                  <span>: {strNomorSlip}</span>
                </div>
              </div>

              {/* Data Karyawan */}
              <div className="mb-6 text-sm">
                <div className="bg-[#8f3d1b] text-white font-extrabold px-4 py-1.5 inline-block mb-3 rounded-r-md shadow-sm w-72 text-sm tracking-wide">
                  DATA KARYAWAN
                </div>
                <table className="w-full font-bold text-sm">
                  <tbody>
                    <tr>
                      <td className="w-36 py-1 text-gray-700">Nama Karyawan</td>
                      <td className="w-4">:</td>
                      <td className="text-black font-extrabold text-base">{cetakData.namaKaryawan || "-"}</td>
                    </tr>
                    <tr>
                      <td className="py-1 text-gray-700">Jabatan</td>
                      <td>:</td>
                      <td className="text-black">{cetakData.jabatan || "KARYAWAN"}</td>
                    </tr>
                    <tr>
                      <td className="py-1 text-gray-700">Rekening Bank</td>
                      <td>:</td>
                      <td className="text-black font-medium">{cetakData.rekeningBank || "-"}</td>
                    </tr>
                    <tr>
                      <td className="py-1 text-gray-700">Keterangan Absen</td>
                      <td>:</td>
                      <td className="text-black">{cetakData.hariHadir} Hari Hadir</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Tabel Rincian Penghasilan & Potongan */}
              <div className="flex gap-6 mb-6 text-sm">
                <div className="flex-1">
                  <table className="w-full border-collapse border-2 border-[#8f3d1b] text-sm">
                    <thead>
                      <tr className="bg-[#8f3d1b] text-white">
                        <th className="border border-[#8f3d1b] px-3 py-2 text-left font-extrabold">RINCIAN PENGHASILAN</th>
                        <th className="border border-[#8f3d1b] px-3 py-2 text-center w-32 font-extrabold">JUMLAH</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: maxRows }).map((_, i) => {
                        const item = incomeList[i];
                        return (
                          <tr key={i}>
                            <td className="border border-[#8f3d1b] px-3 py-2 font-medium">
                              {item ? item.label : <span className="text-transparent">{i + 1}.</span>}
                            </td>
                            <td className="border border-[#8f3d1b] px-3 py-2 text-right font-semibold">
                              {item ? formatAngkaSaja(item.value) : <span className="text-transparent">0</span>}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="font-extrabold bg-amber-100/60 text-black">
                        <td className="border border-[#8f3d1b] px-3 py-2.5">TOTAL PENGHASILAN</td>
                        <td className="border border-[#8f3d1b] px-3 py-2.5 text-right text-[#8f3d1b] text-base">Rp{formatAngkaSaja(totalPenghasilan)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="flex-1">
                  <table className="w-full border-collapse border-2 border-[#8f3d1b] text-sm">
                    <thead>
                      <tr className="bg-[#8f3d1b] text-white">
                        <th className="border border-[#8f3d1b] px-3 py-2 text-left font-extrabold">POTONGAN</th>
                        <th className="border border-[#8f3d1b] px-3 py-2 text-center w-32 font-extrabold">JUMLAH</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: maxRows }).map((_, i) => {
                        const item = deductionList[i];
                        return (
                          <tr key={i}>
                            <td className="border border-[#8f3d1b] px-3 py-2 font-medium">
                              {item ? item.label : <span className="text-transparent">{i + 1}.</span>}
                            </td>
                            <td className="border border-[#8f3d1b] px-3 py-2 text-right font-semibold">
                              {item ? formatAngkaSaja(item.value) : <span className="text-transparent">0</span>}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="font-extrabold bg-amber-100/60 text-black">
                        <td className="border border-[#8f3d1b] px-3 py-2.5">TOTAL POTONGAN</td>
                        <td className="border border-[#8f3d1b] px-3 py-2.5 text-right text-red-700 text-base">Rp{formatAngkaSaja(totalPotongan)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Total Diterima */}
              <div className="flex justify-between items-center mb-5 text-base font-extrabold">
                <div className="text-[#8f3d1b] uppercase tracking-wider text-base">TOTAL DITERIMA (THP)</div>
                <div className="border-2 border-[#8f3d1b] bg-amber-50/50 px-5 py-2.5 w-72 text-right text-[#8f3d1b] text-lg font-black rounded-sm shadow-sm">
                  Rp{formatAngkaSaja(netGajiCetak)}
                </div>
              </div>

              {/* Terbilang */}
              <div className="mb-6 text-sm flex font-bold bg-gray-50 border border-gray-200 p-3 rounded-lg">
                <span className="mr-2 text-gray-700 shrink-0">Terbilang:</span>
                <span className="flex-1 italic text-gray-900 font-extrabold capitalize">( {terbilang(netGajiCetak)} Rupiah )</span>
              </div>

              {/* Tanda Tangan & Catatan */}
              <div className="flex justify-between items-end text-sm mb-4 pt-2">
                <div className="text-sm font-bold text-gray-700">
                  <span>Catatan :</span>
                  <p className="font-normal whitespace-pre-wrap text-gray-600 mt-1 max-w-xs">{cetakData.catatan || "-"}</p>
                </div>
                <div className="text-center w-64">
                  <p className="font-bold">{INFO_YAYASAN.kota}, {strCalculationDate}</p>
                  <p className="text-xs text-gray-500 font-medium mb-12">{INFO_YAYASAN.penandatangan}</p>
                  <div className="border-b border-gray-800 w-48 mx-auto"></div>
                  <p className="text-xs font-bold mt-1 text-gray-700">{INFO_YAYASAN.namaPenandatangan}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* MODAL KELOLA ITEM GAJI CUSTOM */}
      {isManageItemModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setIsManageItemModalOpen(false)}
          />
          <div className="relative bg-white rounded-t-3xl sm:rounded-2xl w-full pb-[env(safe-area-inset-bottom)] sm:pb-0 max-w-lg shadow-2xl z-10 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-700 to-gray-900 px-6 py-4 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/20 rounded-lg">
                  <PlusCircle className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Kelola Komponen Gaji Custom
                  </h3>
                  <p className="text-white/80 text-xs font-medium">
                    Tambah item pemasukan/potongan tambahan untuk tabel & slip
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsManageItemModalOpen(false)}
                className="text-white/70 hover:text-white hover:bg-white/20 p-2 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab Header Navigation */}
            <div className="flex border-b border-gray-200 bg-gray-50/80 px-6 pt-3 shrink-0 gap-2">
              <button
                type="button"
                onClick={() => { setActiveTab("custom"); setEditingItem(null); setEditingStandardKey(null); }}
                className={`pb-3 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${activeTab === "custom"
                  ? "border-emerald-600 text-emerald-700 bg-white rounded-t-xl border-t border-x border-gray-200"
                  : "border-transparent text-gray-500 hover:text-gray-800"
                  }`}
              >
                <PlusCircle className="w-3.5 h-3.5" /> Item Custom Tambahan ({customKomponen.length})
              </button>
              <button
                type="button"
                onClick={() => { setActiveTab("standard"); setEditingItem(null); setEditingStandardKey(null); }}
                className={`pb-3 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${activeTab === "standard"
                  ? "border-emerald-600 text-emerald-700 bg-white rounded-t-xl border-t border-x border-gray-200"
                  : "border-transparent text-gray-500 hover:text-gray-800"
                  }`}
              >
                <Sliders className="w-3.5 h-3.5" /> Edit Item Bawaan Sistem (9)
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {activeTab === "custom" ? (
                <>
                  {/* Form Tambah / Edit Item Custom */}
                  {editingItem ? (
                    <form onSubmit={handleUpdateCustomItem} className="bg-amber-50/70 p-4 rounded-xl border border-amber-200 space-y-4 shadow-sm">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
                          <Pencil className="w-3.5 h-3.5" /> Edit Item Custom: <span className="underline">{editingItem.nama}</span>
                        </h4>
                        <button
                          type="button"
                          onClick={() => setEditingItem(null)}
                          className="text-xs text-gray-500 hover:text-gray-800 underline font-medium"
                        >
                          Batal Edit
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">Nama Item Komponen</label>
                        <input
                          type="text"
                          value={editingItem.nama}
                          onChange={(e) => setEditingItem({ ...editingItem, nama: e.target.value })}
                          placeholder="Contoh: Bonus Tarian, Potongan Seragam, dll."
                          className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">Dampak Terhadap Gaji</label>
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => setEditingItem({ ...editingItem, tipe: "pemasukan" })}
                            className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${editingItem.tipe === "pemasukan"
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                              }`}
                          >
                            <TrendingUp className="w-3.5 h-3.5" /> Gaji Bertambah (+ Pemasukan)
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingItem({ ...editingItem, tipe: "potongan" })}
                            className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${editingItem.tipe === "potongan"
                              ? "bg-red-600 text-white border-red-600 shadow-sm"
                              : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                              }`}
                          >
                            <TrendingDown className="w-3.5 h-3.5" /> Gaji Terpotong (- Potongan)
                          </button>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={isAddingItem || !editingItem.nama.trim()}
                          className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2"
                        >
                          <Save className="w-4 h-4" /> {isAddingItem ? "Menyimpan..." : "Simpan Perubahan"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingItem(null)}
                          className="px-4 py-2.5 bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 rounded-xl text-xs font-bold transition-all"
                        >
                          Batal
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleTambahCustomItem} className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200/80 space-y-4">
                      <h4 className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Tambah Item Komponen Baru</h4>
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">Nama Item Komponen</label>
                        <input
                          type="text"
                          value={newNamaItem}
                          onChange={(e) => setNewNamaItem(e.target.value)}
                          placeholder="Contoh: Bonus Tarian, Potongan Seragam, dll."
                          className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">Dampak Terhadap Gaji</label>
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => setNewTipeItem("pemasukan")}
                            className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${newTipeItem === "pemasukan"
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                              }`}
                          >
                            <TrendingUp className="w-3.5 h-3.5" /> Gaji Bertambah (+ Pemasukan)
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewTipeItem("potongan")}
                            className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${newTipeItem === "potongan"
                              ? "bg-red-600 text-white border-red-600 shadow-sm"
                              : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                              }`}
                          >
                            <TrendingDown className="w-3.5 h-3.5" /> Gaji Terpotong (- Potongan)
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isAddingItem || !newNamaItem.trim()}
                        className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2"
                      >
                        <Plus className="w-4 h-4" /> {isAddingItem ? "Menyimpan..." : "Simpan Item Komponen"}
                      </button>
                    </form>
                  )}

                  {/* Daftar Item Custom */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wider">Daftar Komponen Custom Tersimpan ({customKomponen.length})</h4>
                    {customKomponen.length === 0 ? (
                      <p className="text-xs text-gray-400 italic py-3 text-center border border-dashed border-gray-200 rounded-xl">
                        Belum ada komponen gaji custom yang ditambahkan.
                      </p>
                    ) : (
                      <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                        {customKomponen.map((item) => (
                          <div
                            key={item.id}
                            className={`p-3 flex items-center justify-between transition-colors ${editingItem?.id === item.id ? "bg-amber-50" : "bg-white hover:bg-gray-50"
                              }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${item.tipe === "pemasukan"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-red-100 text-red-700"
                                }`}>
                                {item.tipe === "pemasukan" ? "+ Pemasukan" : "- Potongan"}
                              </span>
                              <span className="text-sm font-bold text-gray-800">{item.nama}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleStartEdit(item)}
                                className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-100 rounded-lg transition-colors"
                                title="Edit Komponen"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleHapusCustomItem(item.id, item.nama)}
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Hapus Komponen"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                /* Tab Komponen Bawaan Sistem */
                <div className="space-y-4">
                  <div className="bg-blue-50/70 p-3.5 rounded-xl border border-blue-200 text-xs text-blue-800 space-y-1">
                    <p className="font-bold">Edit Penamaan Komponen Bawaan Sistem</p>
                    <p className="text-blue-700">Anda dapat mengubah label/nama tampilan komponen standar seperti Terlambat/Kostum, Kasbon Makanan, Potongan Bulanan, dll. Nama baru akan otomatis muncul di tabel rekapan dan slip gaji.</p>
                  </div>

                  <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden bg-white">
                    {[
                      { key: "lembur", labelDefault: "Lembur", tipe: "pemasukan" },
                      { key: "thr", labelDefault: "Bonus THR", tipe: "pemasukan" },
                      { key: "homestay", labelDefault: "Bonus Homestay", tipe: "pemasukan" },
                      { key: "tidakHadir", labelDefault: "Tidak Hadir", tipe: "potongan" },
                      { key: "kasbonLama", labelDefault: "Kasbon", tipe: "potongan" },
                      { key: "dendaKostum", labelDefault: "Terlambat / Kostum", tipe: "potongan" },
                      { key: "kasbonMakanan", labelDefault: "Kasbon Makanan", tipe: "potongan" },
                      { key: "potonganBulanan", labelDefault: "Potongan Bulanan", tipe: "potongan" },
                      { key: "panjar", labelDefault: "Panjar", tipe: "potongan" },
                    ].map((item) => {
                      const isEditing = editingStandardKey === item.key;
                      const activeLabel = standardLabels[item.key] || item.labelDefault;

                      return (
                        <div key={item.key} className="p-3 bg-white hover:bg-gray-50/80 transition-colors">
                          {isEditing ? (
                            <div className="space-y-2 bg-amber-50/80 p-2.5 rounded-lg border border-amber-200">
                              <div className="flex justify-between items-center text-xs">
                                <span className="font-bold text-amber-900">Ubah Nama: {item.labelDefault}</span>
                                <span className="text-[10px] text-gray-500">Default: &quot;{item.labelDefault}&quot;</span>
                              </div>
                              <input
                                type="text"
                                value={editingStandardValue}
                                onChange={(e) => setEditingStandardValue(e.target.value)}
                                className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold"
                              />
                              <div className="flex gap-2 justify-end pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleSaveStandardLabel(item.key, item.labelDefault)}
                                  className="px-2.5 py-1 text-[10px] font-bold text-gray-600 hover:text-gray-800 bg-gray-200/70 hover:bg-gray-200 rounded"
                                >
                                  Reset Default
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingStandardKey(null)}
                                  className="px-2.5 py-1 text-[10px] font-bold text-gray-600 hover:text-gray-800 bg-white border border-gray-300 rounded"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveStandardLabel(item.key, editingStandardValue)}
                                  className="px-3 py-1 text-[10px] font-bold text-white bg-amber-600 hover:bg-amber-700 rounded shadow-sm"
                                >
                                  Simpan
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${item.tipe === "pemasukan" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                                  }`}>
                                  {item.tipe === "pemasukan" ? "+ Pemasukan" : "- Potongan"}
                                </span>
                                <div>
                                  <span className="text-sm font-bold text-gray-800">{activeLabel}</span>
                                  {activeLabel !== item.labelDefault && (
                                    <span className="text-[10px] text-gray-400 block">(Bawaan: {item.labelDefault})</span>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStandardKey(item.key);
                                  setEditingStandardValue(activeLabel);
                                }}
                                className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-100 rounded-lg transition-colors flex items-center gap-1 text-xs font-bold"
                                title="Edit Nama Komponen"
                              >
                                <Pencil className="w-3.5 h-3.5" /> Edit
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setIsManageItemModalOpen(false)}
                className="px-4 py-2 bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 rounded-xl text-xs font-bold transition-all shadow-sm"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: ${isCetakTabel ? '0.4cm 0.3cm' : '0.8cm 0.6cm'};
          }
          body {
            background-color: white !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          html,
          body,
          #__next,
          main,
          div {
            margin-left: 0 !important;
            margin-right: 0 !important;
          }
          [class*="ml-"] {
            margin-left: 0 !important;
          }
          aside,
          nav,
          header {
            display: none !important;
          }
          .print\\:hidden {
            display: none !important;
          }
          .slip-container {
            page-break-after: always;
            width: 100% !important;
            max-width: 100% !important;
            padding: 12px 16px !important;
            box-sizing: border-box !important;
          }
          .slip-container:last-child {
            page-break-after: auto;
          }
          .cetak-tabel-potret {
            width: 100% !important;
            padding: 0 !important;
          }
          .cetak-tabel-potret table {
            width: 100% !important;
            table-layout: fixed !important;
          }
        }
      `}</style>
    </div>
  );
}
