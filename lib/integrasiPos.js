/**
 * ============================================================================
 * INTEGRASI KASIR (rep-pos-app) -> JURNAL UMUM SIK-REP
 * ============================================================================
 * Mengubah rekap harian per unit usaha dari aplikasi kasir menjadi baris jurnal.
 *
 * Per hari & per unit usaha:
 *   KAS     : Debit KAS            / Kredit Pendapatan unit  (dibayar tunai + non-tunai di hari transaksi)
 *   PIUTANG : Debit PIUTANG USAHA  / Kredit Pendapatan unit  (penjualan BON / tempo yang belum dibayar)
 *   RETUR   : Debit Pendapatan unit/ Kredit KAS              (pengembalian dana retur)
 * Per hari:
 *   PELUNASAN: Debit KAS           / Kredit PIUTANG USAHA    (cicilan / pelunasan BON)
 * Per kas keluar (biaya operasional Berita Acara & kas keluar manual kasir):
 *   BIAYA   : Debit akun biaya     / Kredit KAS
 *
 * Setiap baris punya ID tetap (tanggal_unit_jenis) sehingga tidak bisa diimpor dua kali.
 */

export const AKUN_KAS = "KAS";
export const AKUN_PIUTANG = "PIUTANG USAHA";

/** Pemetaan bawaan kode unit di kasir -> akun pendapatan SIK-REP (bisa diubah di halaman Integrasi Kasir) */
export const PEMETAAN_BAWAAN = {
  TAMAN_ETNIK: "Pendapatan Kostum Masuk",
  SEWA_KOSTUM_KELUAR: "Pendapatan Kostum Masuk",
  TOKO_SOUVENIR: "Pendapatan Toko Sovenir",
  KAFE_RESTO: "Pendapatan Yaswar Cafe",
  KIOS: "Pendapatan Kios",
  JASA_FOTOGRAFER: "Pendapatan Jasa Fotografer",
  PAKET_EDUKASI: "Pendapatan Paket Edukasi",
  LAINNYA: "Pendapatan Lain-lain",
};

export const LABEL_JENIS = {
  KAS: "Penjualan tunai & non-tunai",
  PIUTANG: "Penjualan BON / tempo",
  RETUR: "Retur penjualan",
  PELUNASAN: "Pelunasan piutang BON",
  BIAYA: "Biaya operasional",
};

// ----------------------------------------------------------------------------
// BIAYA OPERASIONAL
// ----------------------------------------------------------------------------

/** Nilai pemetaan khusus: kelompok biaya ini tidak diimpor */
export const LEWATI = "__LEWATI__";

/**
 * Kelompok biaya kasir -> akun biaya SIK-REP (bawaan, bisa diubah).
 * GAJI & PANJAR dilewati karena SIK-REP mencatatnya sendiri lewat modul Gaji & Panjar.
 * RETUR dilewati karena refund retur sudah mengurangi pendapatan di rekap penjualan.
 */
export const KELOMPOK_BIAYA = {
  GAJI: { label: "Gaji & Upah", akun: LEWATI },
  PANJAR: { label: "Panjar / Kasbon", akun: LEWATI },
  RETUR: { label: "Refund Retur Penjualan", akun: LEWATI },
  LISTRIK: { label: "Listrik & Air", akun: "Biaya Listrik" },
  INTERNET: { label: "Internet & Pulsa", akun: "Biaya Wifi" },
  MAKAN: { label: "Konsumsi / Makan Karyawan", akun: "Biaya Makan Karyawan" },
  REPARASI: { label: "Reparasi & Servis", akun: "Biaya Reparasi" },
  PERLENGKAPAN: { label: "Perlengkapan & ATK", akun: "Biaya Perlengkapan" },
  DRIVER: { label: "Driver", akun: "Biaya Driver" },
  TRANSPORT: { label: "Transportasi & BBM", akun: "Biaya Transportasi" },
  KEBERSIHAN: { label: "Kebersihan", akun: "Biaya Kebersihan" },
  CAFE: { label: "Belanja Kafe & Resto", akun: "Biaya Cafe" },
  TOKO: { label: "Belanja Toko Souvenir", akun: "Biaya Toko" },
  KIOS: { label: "Belanja Kios", akun: "Biaya Kios" },
  KOSTUM: { label: "Kostum & Taman Etnik", akun: "Biaya Kostum" },
  UTANG_SUPPLIER: { label: "Pelunasan Utang Supplier", akun: "Biaya Toko" },
  DIVIDEN: { label: "Dividen / Prive", akun: "PRIVE" },
  LAINNYA: { label: "Operasional Lain-lain", akun: "Biaya Lain-lain" },
};

export const PEMETAAN_BIAYA_BAWAAN = Object.fromEntries(Object.entries(KELOMPOK_BIAYA).map(([k, v]) => [k, v.akun]));

/**
 * Menentukan kelompok biaya dari kategori & keterangan kas keluar kasir.
 * Urutan kata kunci mengikuti aturan "Beban Operasional" Laporan Bulanan kasir,
 * ditambah kategori unit usaha Berita Acara (mis. "Kafe & Resto").
 */
export const klasifikasiBiaya = (kategori = "", keterangan = "") => {
  const kat = String(kategori).toLowerCase();
  const teks = `${kat} ${String(keterangan).toLowerCase()}`;
  const ada = (...kata) => kata.some((k) => teks.includes(k));

  if (kat.includes("retur penjualan") || kat.includes("refund")) return "RETUR";
  if (kat.includes("utang supplier") || kat.includes("hutang supplier")) return "UTANG_SUPPLIER";
  if (kat.includes("dividen") || kat.includes("prive")) return "DIVIDEN";
  if (ada("gaji", "upah", "salary", "lembur", "bonus")) return "GAJI";
  if (ada("panjar", "kasbon")) return "PANJAR";
  if (ada("listrik", "pln", "token", "pdam")) return "LISTRIK";
  if (ada("internet", "wifi", "pulsa", "kuota")) return "INTERNET";
  if (ada("makan", "lunch", "snack", "konsumsi")) return "MAKAN";
  if (ada("reparasi", "servis", "service", "bengkel", "rusak")) return "REPARASI";
  if (ada("perlengkapan", "atk", "kertas", "nota", "kresek", "plastik")) return "PERLENGKAPAN";
  if (ada("driver", "sopir")) return "DRIVER";
  if (ada("bensin", "bbm", "transport", "ongkir", "kurir", "ekspedisi")) return "TRANSPORT";
  if (ada("kebersihan", "sampah")) return "KEBERSIHAN";
  if (ada("kafe", "café", "cafe", "resto")) return "CAFE";
  if (ada("souvenir", "sovenir", "toko")) return "TOKO";
  if (ada("kios")) return "KIOS";
  if (ada("kostum", "taman etnik", "tiket")) return "KOSTUM";
  return "LAINNYA";
};

/**
 * Baris jurnal biaya: satu kas keluar = satu jurnal (Debit akun biaya / Kredit KAS).
 * Kelompok yang dipetakan ke LEWATI tidak menghasilkan jurnal.
 */
export const susunBarisBiaya = (pengeluaran = [], pemetaanBiaya = PEMETAAN_BIAYA_BAWAAN) =>
  pengeluaran
    .map((p) => {
      const kelompok = klasifikasiBiaya(p.kategori, p.keterangan);
      const akun = pemetaanBiaya[kelompok] ?? PEMETAAN_BIAYA_BAWAAN[kelompok];
      return { p, kelompok, akun };
    })
    .filter(({ p, akun }) => akun && akun !== LEWATI && (Number(p.jumlah) || 0) > 0)
    .map(({ p, kelompok, akun }) => ({
      id: `${p.tanggal}_BIAYA_${p.id}`,
      tanggal: p.tanggal,
      jenis: "BIAYA",
      kodeUnit: kelompok,
      labelUnit: KELOMPOK_BIAYA[kelompok]?.label || kelompok,
      nominal: Number(p.jumlah),
      debit: akun,
      kredit: AKUN_KAS,
      keterangan: `Kasir${p.beritaAcara ? " (Berita Acara)" : ""} ${formatTglPendek(p.tanggal)} – ${p.keterangan || p.kategori}`.slice(0, 160),
    }));

/** Ringkasan kas keluar per kelompok, termasuk yang dilewati (untuk ditampilkan) */
export const ringkasBiaya = (pengeluaran = [], pemetaanBiaya = PEMETAAN_BIAYA_BAWAAN) => {
  const m = new Map();
  pengeluaran.forEach((p) => {
    const kelompok = klasifikasiBiaya(p.kategori, p.keterangan);
    const x = m.get(kelompok) || {
      kode: kelompok,
      label: KELOMPOK_BIAYA[kelompok]?.label || kelompok,
      akun: pemetaanBiaya[kelompok] ?? PEMETAAN_BIAYA_BAWAAN[kelompok],
      jumlah: 0,
      baris: 0,
      beritaAcara: 0,
    };
    x.jumlah += Number(p.jumlah) || 0;
    x.baris += 1;
    if (p.beritaAcara) x.beritaAcara += 1;
    m.set(kelompok, x);
  });
  return [...m.values()].sort((a, b) => b.jumlah - a.jumlah);
};

const formatTglPendek = (tgl) => {
  const [, m, d] = String(tgl).split("-");
  return `${d}/${m}`;
};

const formatTgl = (tgl) => {
  const [y, m, d] = tgl.split("-");
  return `${d}/${m}/${y}`;
};

/**
 * @param {Array} hari     rekap.hari dari API kasir
 * @param {Object} pemetaan kode unit -> nama akun pendapatan
 * @returns {Array} baris jurnal { id, tanggal, jenis, kodeUnit, labelUnit, nominal, debit, kredit, keterangan }
 */
export const susunBarisImpor = (hari = [], pemetaan = PEMETAAN_BAWAAN) => {
  const akunUnit = (kode) => pemetaan[kode] || PEMETAAN_BAWAAN[kode] || PEMETAAN_BAWAAN.LAINNYA;
  const baris = [];

  hari.forEach((h) => {
    (h.unit || []).forEach((u) => {
      const pendapatan = akunUnit(u.kode);
      const dasar = { tanggal: h.tanggal, kodeUnit: u.kode, labelUnit: u.label };
      const kas = (Number(u.tunai) || 0) + (Number(u.nonTunai) || 0);
      if (kas > 0) {
        baris.push({
          ...dasar,
          id: `${h.tanggal}_${u.kode}_KAS`,
          jenis: "KAS",
          nominal: kas,
          debit: AKUN_KAS,
          kredit: pendapatan,
          keterangan: `Kasir ${u.label} ${formatTgl(h.tanggal)} – penjualan tunai/non-tunai`,
        });
      }
      if ((Number(u.piutangBaru) || 0) > 0) {
        baris.push({
          ...dasar,
          id: `${h.tanggal}_${u.kode}_PIUTANG`,
          jenis: "PIUTANG",
          nominal: Number(u.piutangBaru),
          debit: AKUN_PIUTANG,
          kredit: pendapatan,
          keterangan: `Kasir ${u.label} ${formatTgl(h.tanggal)} – penjualan BON/tempo`,
        });
      }
      if ((Number(u.retur) || 0) > 0) {
        baris.push({
          ...dasar,
          id: `${h.tanggal}_${u.kode}_RETUR`,
          jenis: "RETUR",
          nominal: Number(u.retur),
          debit: pendapatan,
          kredit: AKUN_KAS,
          keterangan: `Kasir ${u.label} ${formatTgl(h.tanggal)} – retur penjualan`,
        });
      }
    });

    const lunas = Number(h.pelunasanPiutang?.total) || 0;
    if (lunas > 0) {
      baris.push({
        id: `${h.tanggal}_PELUNASAN`,
        tanggal: h.tanggal,
        jenis: "PELUNASAN",
        kodeUnit: "PELUNASAN",
        labelUnit: "Pelunasan BON",
        nominal: lunas,
        debit: AKUN_KAS,
        kredit: AKUN_PIUTANG,
        keterangan: `Kasir ${formatTgl(h.tanggal)} – pelunasan piutang BON pelanggan`,
      });
    }
  });

  return baris;
};

/**
 * Status tiap baris dibanding catatan impor yang tersimpan.
 * Baris impor lama yang kini tidak ada lagi di kasir ikut dikembalikan (nominal 0, status "berubah").
 */
export const statusBaris = (baris, catatanImpor = {}) => {
  const hasil = baris.map((b) => {
    const c = catatanImpor[b.id];
    let status = "belum";
    if (c?.jurnalId) {
      status = c.nominal === b.nominal && c.debit === b.debit && c.kredit === b.kredit ? "sudah" : "berubah";
    }
    return { ...b, status, catatan: c || null };
  });
  const ada = new Set(baris.map((b) => b.id));
  Object.entries(catatanImpor).forEach(([id, c]) => {
    if (!ada.has(id) && c?.jurnalId) {
      hasil.push({
        id,
        tanggal: c.tanggal,
        jenis: c.jenis,
        kodeUnit: c.kodeUnit,
        labelUnit: c.labelUnit,
        nominal: 0,
        debit: c.debit,
        kredit: c.kredit,
        keterangan: `${c.labelUnit} – tidak ada lagi di kasir (transaksi dihapus/diubah)`,
        status: "berubah",
        catatan: c,
      });
    }
  });
  return hasil.sort((a, b) => (a.tanggal === b.tanggal ? a.id.localeCompare(b.id) : a.tanggal.localeCompare(b.tanggal)));
};
