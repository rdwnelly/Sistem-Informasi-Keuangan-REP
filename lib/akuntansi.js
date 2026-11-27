/**
 * ============================================================================
 * PUSTAKA AKUNTANSI BERSAMA (SIK-REP)
 * ============================================================================
 * Satu-satunya tempat aturan saldo normal dan perhitungan saldo per periode.
 * Dipakai oleh lib/firestore.js (pencatatan) dan seluruh halaman laporan
 * agar angka di setiap laporan selalu konsisten.
 */

// Tipe akun yang bertambah di sisi DEBIT. Sisanya (Hutang, Modal, Pendapatan)
// bertambah di sisi KREDIT.
export const TIPE_DEBIT_NORMAL = ["Aset", "Piutang", "Biaya"];
export const TIPE_RIIL = ["Aset", "Piutang", "Hutang", "Modal"];
export const TIPE_NOMINAL = ["Pendapatan", "Biaya"];
export const URUTAN_TIPE = ["Aset", "Piutang", "Hutang", "Modal", "Pendapatan", "Biaya"];

// Akun bertipe "Aset" yang tergolong Aset Tetap (tanah, bangunan, dsb.)
export const AKUN_ASET_TETAP = ["TANAH", "BANGUNAN", "KENDARAAN", "PERALATAN & INVENTARIS"];
export const isAsetTetap = (nama = "") => AKUN_ASET_TETAP.includes(String(nama).toUpperCase());

// Akun penyeimbang yang hanya muncul di laporan (tidak disimpan di database)
export const AKUN_EKUITAS_SALDO_AWAL = "Ekuitas Saldo Awal (Penyeimbang Single-Entry)";
export const AKUN_SALDO_LABA_LALU = "Saldo Laba (Rugi) Periode Sebelumnya";

export const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const isDebitNormal = (tipe, nama = "") =>
  TIPE_DEBIT_NORMAL.includes(tipe) || String(nama).toUpperCase().includes("KAS");

/** Perubahan saldo akun bila akun berada di sisi debit (+) atau kredit (-) */
export const efekMutasi = (tipe, nama, posisi, nominal) => {
  const naikDiDebit = isDebitNormal(tipe, nama);
  if (posisi === "debit") return naikDiDebit ? nominal : -nominal;
  return naikDiDebit ? -nominal : nominal;
};

/** Saldo tampilan dari nilai net (debit - kredit) sesuai saldo normal akun */
// "0 - x" (bukan "-x") agar tidak menghasilkan -0 yang tampil sebagai "-Rp 0"
const lawan = (x) => 0 - x;

export const saldoDariNet = (tipe, nama, net) => (isDebitNormal(tipe, nama) ? net : lawan(net));

export const formatRupiah = (angka) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(Number(angka) || 0);

export const formatTanggal = (tgl, bulan = "short") => {
  if (!tgl) return "-";
  const d = new Date(tgl);
  if (isNaN(d)) return String(tgl);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: bulan, year: "numeric" });
};

export const tanggalHariIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Daftar tahun untuk dropdown: 2024 s.d. tahun depan (ikut melebar bila perlu) */
export const getDaftarTahun = (tahunTerpilih) => {
  const akhir = Math.max(new Date().getFullYear() + 1, Number(tahunTerpilih) || 0);
  const awal = Math.min(2024, Number(tahunTerpilih) || 2024);
  const hasil = [];
  for (let t = awal; t <= akhir; t++) hasil.push(t);
  return hasil;
};

/**
 * Rentang tanggal (string YYYY-MM-DD, inklusif) untuk filter laporan.
 * filterTipe: "semua" | "bulanan" | "tahunan"
 */
export const getRentangPeriode = (filterTipe, bulan, tahun) => {
  if (filterTipe === "bulanan") {
    const mm = String(bulan).padStart(2, "0");
    const hariTerakhir = new Date(tahun, bulan, 0).getDate();
    return { mulai: `${tahun}-${mm}-01`, akhir: `${tahun}-${mm}-${String(hariTerakhir).padStart(2, "0")}` };
  }
  if (filterTipe === "tahunan") return { mulai: `${tahun}-01-01`, akhir: `${tahun}-12-31` };
  return { mulai: null, akhir: null };
};

export const labelPeriode = (filterTipe, bulan, tahun) => {
  if (filterTipe === "bulanan") return `${NAMA_BULAN[bulan - 1].toUpperCase()} ${tahun}`;
  if (filterTipe === "tahunan") return `TAHUN ${tahun}`;
  return "SEMUA WAKTU";
};

const ambilNama = (sisi) =>
  sisi && typeof sisi === "object" ? sisi.nama || "" : String(sisi || "");

const kosong = () => ({ net: {}, singleEntry: 0 });

const tambahNet = (wadah, nama, nilai) => {
  if (!nama) return;
  wadah.net[nama] = (wadah.net[nama] || 0) + nilai;
};

/**
 * Menghitung nilai net (debit - kredit) setiap akun dari daftar jurnal,
 * dipisah menjadi jendela "sebelum" (< mulai) dan "selama" (mulai..akhir).
 * Jurnal setelah tanggal akhir diabaikan.
 */
export const hitungNetPerJendela = (jurnalList, { mulai = null, akhir = null } = {}) => {
  const sebelum = kosong();
  const selama = kosong();

  jurnalList.forEach((trx) => {
    if (!trx.tanggal) return;
    if (akhir && trx.tanggal > akhir) return;
    const wadah = mulai && trx.tanggal < mulai ? sebelum : selama;
    const nominal = Number(trx.nominal) || 0;
    const dNama = ambilNama(trx.akunDebit);
    const kNama = ambilNama(trx.akunKredit);

    tambahNet(wadah, dNama, nominal);
    tambahNet(wadah, kNama, -nominal);

    // Single-entry hanya punya satu sisi; selisihnya dicatat agar laporan
    // dapat diseimbangkan dengan akun "Ekuitas Saldo Awal".
    if (trx.isSingleEntry || !dNama || !kNama) {
      if (dNama && !kNama) wadah.singleEntry += nominal;
      if (kNama && !dNama) wadah.singleEntry -= nominal;
    }
  });

  return { sebelum, selama };
};

/**
 * Menyusun saldo seluruh akun untuk sebuah periode.
 *
 * mode "posisi" (bawaan): akun riil (Aset, Piutang, Hutang, Modal) dihitung
 *   kumulatif s.d. akhir periode, akun nominal (Pendapatan, Biaya) hanya
 *   periode berjalan, dan laba periode sebelumnya ditampilkan sebagai
 *   "Saldo Laba (Rugi) Periode Sebelumnya" agar tetap seimbang.
 * mode "mutasi": semua akun hanya menghitung transaksi di dalam periode.
 *
 * Hasil: array { nama, tipe, id, saldo, isVirtual }
 */
export const hitungSaldoPeriode = (akunList, jurnalList, { filterTipe = "semua", bulan, tahun, mode = "posisi" } = {}) => {
  const rentang = getRentangPeriode(filterTipe, bulan, tahun);
  const { sebelum, selama } = hitungNetPerJendela(jurnalList, rentang);
  const kumulatif = mode === "posisi";

  const hasil = akunList.map((akun) => {
    let net = selama.net[akun.nama] || 0;
    if (kumulatif && TIPE_RIIL.includes(akun.tipe)) net += sebelum.net[akun.nama] || 0;
    return { ...akun, saldo: saldoDariNet(akun.tipe, akun.nama, net), isVirtual: false };
  });

  // Penyeimbang single-entry (akun ekuitas, bersaldo normal kredit)
  const singleEntry = selama.singleEntry + (kumulatif ? sebelum.singleEntry : 0);
  if (singleEntry !== 0) {
    hasil.push({ id: "", nama: AKUN_EKUITAS_SALDO_AWAL, tipe: "Modal", saldo: singleEntry, isVirtual: true });
  }

  // Laba periode sebelumnya (hanya mode posisi dengan batas awal)
  if (kumulatif && rentang.mulai) {
    const namaNominal = new Set(akunList.filter((a) => TIPE_NOMINAL.includes(a.tipe)).map((a) => a.nama));
    let netNominal = 0;
    Object.entries(sebelum.net).forEach(([nama, net]) => {
      if (namaNominal.has(nama)) netNominal += net;
    });
    if (netNominal !== 0) {
      hasil.push({ id: "", nama: AKUN_SALDO_LABA_LALU, tipe: "Modal", saldo: lawan(netNominal), isVirtual: true });
    }
  }

  return hasil;
};

/**
 * Menyusun komponen Laporan Keuangan SAK EMKM (Laba Rugi, Perubahan Ekuitas,
 * Posisi Keuangan) untuk sebuah periode.
 */
export const susunLaporanKeuangan = (akunList, jurnalList, { filterTipe = "semua", bulan, tahun, mode = "posisi" } = {}) => {
  const rentang = getRentangPeriode(filterTipe, bulan, tahun);
  const { sebelum: sblmAsli, selama } = hitungNetPerJendela(jurnalList, rentang);
  // Mode mutasi: abaikan semua transaksi sebelum periode
  const sebelum = mode === "posisi" ? sblmAsli : kosong();

  const pendapatan = [];
  const beban = [];
  const aset = [];
  const kewajiban = [];
  let modalAwalAkun = 0;
  let setoranModal = 0;
  let prive = 0;
  let labaSebelum = 0;

  akunList.forEach((akun) => {
    const netSblm = sebelum.net[akun.nama] || 0;
    const netSlm = selama.net[akun.nama] || 0;
    const isPrive = akun.nama.toLowerCase().includes("prive");

    if (akun.tipe === "Pendapatan" || akun.tipe === "Biaya") {
      labaSebelum += lawan(netSblm); // pendapatan (kredit) menambah, biaya (debit) mengurangi
      const saldo = saldoDariNet(akun.tipe, akun.nama, netSlm);
      if (saldo === 0) return;
      (akun.tipe === "Pendapatan" ? pendapatan : beban).push({ nama: akun.nama, nilai: saldo });
    } else if (akun.tipe === "Aset" || akun.tipe === "Piutang") {
      const saldo = netSblm + netSlm;
      if (saldo !== 0) aset.push({ nama: akun.nama, nilai: saldo, tetap: isAsetTetap(akun.nama) });
    } else if (akun.tipe === "Hutang") {
      const saldo = lawan(netSblm + netSlm);
      if (saldo !== 0) kewajiban.push({ nama: akun.nama, nilai: saldo });
    } else if (akun.tipe === "Modal") {
      // Modal & Prive di periode sebelumnya membentuk modal awal
      modalAwalAkun += lawan(netSblm);
      if (isPrive) prive += netSlm; // prive bertambah di debit
      else setoranModal += lawan(netSlm);
    }
  });

  const urut = (a, b) => a.nama.localeCompare(b.nama);
  [pendapatan, beban, aset, kewajiban].forEach((l) => l.sort(urut));

  const totalPendapatan = pendapatan.reduce((s, i) => s + i.nilai, 0);
  const totalBeban = beban.reduce((s, i) => s + i.nilai, 0);
  const labaBersih = totalPendapatan - totalBeban;

  const modalAwal = modalAwalAkun + labaSebelum + sebelum.singleEntry;
  const saldoAwalPeriode = selama.singleEntry; // saldo awal (single-entry) yang diinput pada periode ini
  const modalAkhir = modalAwal + setoranModal + saldoAwalPeriode + labaBersih - prive;

  const totalAset = aset.reduce((s, i) => s + i.nilai, 0);
  const totalKewajiban = kewajiban.reduce((s, i) => s + i.nilai, 0);

  return {
    labaRugi: { pendapatan, beban, totalPendapatan, totalBeban, labaBersih },
    perubahanEkuitas: { modalAwal, setoranModal, saldoAwalPeriode, labaBersih, prive, modalAkhir },
    posisi: {
      aset,
      kewajiban,
      totalAset,
      totalKewajiban,
      totalEkuitas: modalAkhir,
      totalKewajibanDanEkuitas: totalKewajiban + modalAkhir,
      selisih: totalAset - (totalKewajiban + modalAkhir),
    },
  };
};

// ============================================================================
// BAGAN AKUN (dipakai Jurnal Umum, Setup Akun, dan Integrasi Kasir)
// ============================================================================
export const KATEGORI_AKUN = [
  {
    tipe: "Aset",
    akun: [
      "KAS",
      "INVESTASI",
      "PERSEDIAAN TOKO",
    ],
  },
  {
    tipe: "Aset",
    label: "Aset Tetap",
    akun: ["TANAH", "BANGUNAN", "KENDARAAN", "PERALATAN & INVENTARIS"],
  },
  {
    tipe: "Piutang",
    akun: [
      "PIUTANG Christian Wanma",
      "PIUTANG Mitshi Wanma",
      "PIUTANG Nikel Wanma",
      "PIUTANG Rose Mayor",
      "PIUTANG USAHA",
      "PIUTANG LAIN-LAIN",
    ],
  },
  {
    tipe: "Hutang",
    akun: [
      "Hutang Dagang Jayapura",
      "Hutang Bank BRI",
      "Hutang Mandiri",
      "Hutang Rahmad Husain",
      "Hutang Tanah Abraham Fricky",
    ],
  },
  { tipe: "Modal", akun: ["Modal Pemilik", "PRIVE"] },
  {
    tipe: "Pendapatan",
    akun: [
      "Pendapatan Kostum Masuk",
      "Pendapatan Toko Sovenir",
      "Pendapatan Yaswar Cafe",
      "Pendapatan Kios",
      "Pendapatan Jasa Fotografer",
      "Pendapatan Paket Edukasi",
      "Pendapatan Lain-lain",
    ],
  },
  {
    tipe: "Biaya",
    akun: [
      "Biaya Cafe",
      "Biaya Perlengkapan",
      "Biaya Kios",
      "Biaya Toko",
      "Biaya Transportasi",
      "Biaya Reparasi",
      "Biaya Gaji Karyawan",
      "Biaya Listrik",
      "Biaya Tenaga Langsung",
      "Biaya Driver",
      "Biaya Wifi",
      "Biaya Makan Karyawan",
      "Biaya Kostum",
      "Biaya Kebersihan",
      "Biaya Lain-lain",
    ],
  },
];

/** ID dokumen akun dari namanya, mis. "PERALATAN & INVENTARIS" -> "peralatan_inventaris" */
export const buatIdAkun = (nama) =>
  nama
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
