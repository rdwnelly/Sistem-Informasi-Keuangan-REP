/**
 * ============================================================================
 * SLIP GAJI — sumber tunggal identitas slip & penyusun pesan WhatsApp
 * ============================================================================
 * Dipakai oleh PDF slip (app/rekapan-gaji) dan pesan WhatsApp agar isinya
 * selalu sama: kop, periode, nomor slip, data karyawan, rincian penghasilan,
 * potongan, total diterima (THP), terbilang, catatan, dan pengesahan.
 */

export const INFO_YAYASAN = {
  nama: "RUMAH ETNIK PAPUA",
  alamat: "Aimas - Klamono KM 21, Kabupaten Sorong, Papua Barat Daya",
  kontak: "No. HP: 0821 9986 7918 | Email: officialrumahetnikpapua@gmail.com",
  kota: "Sorong",
  penandatangan: "Manager / Pimpinan",
  namaPenandatangan: "( Management REP )",
};

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** Nomor slip, contoh: REP/SG/XI/2026/3 (urutan = posisi karyawan di rekapan) */
export const nomorSlip = (bulan, tahun, urutan) => `REP/SG/${ROMAWI[bulan - 1]}/${tahun}/${urutan}`;

export const periodeSlip = (bulan, tahun) => `${NAMA_BULAN[bulan - 1]} ${tahun}`;

/** Tanggal pengesahan slip = tanggal kalkulasi disimpan */
export const tanggalSlip = (iso) => {
  const d = iso ? new Date(iso) : new Date();
  return `${d.getDate()} ${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()}`;
};

const angka = (n) => new Intl.NumberFormat("id-ID").format(Number(n) || 0);

// Lebar baris tabel monospace di WhatsApp (aman untuk layar HP)
const LEBAR = 30;

/** Satu baris "label ...... nilai" rata kanan; label panjang dipecah ke baris sendiri */
const baris = (label, nilai, lebar = LEBAR) => {
  const kiri = String(label);
  const kanan = String(nilai);
  if (kiri.length + 1 + kanan.length <= lebar) {
    return kiri + " ".repeat(lebar - kiri.length - kanan.length) + kanan;
  }
  return `${kiri}\n${" ".repeat(Math.max(0, lebar - kanan.length))}${kanan}`;
};

const garis = (lebar = LEBAR, karakter = "-") => karakter.repeat(lebar);

/** Baris "Label : nilai" untuk blok data karyawan */
const dataBaris = (label, nilai) => `${label.padEnd(9)}: ${nilai}`;

/**
 * Menyusun pesan WhatsApp slip gaji yang strukturnya sama dengan PDF.
 * Bagian tabel memakai blok monospace (```) agar angka rata kanan di WhatsApp.
 */
export const susunPesanSlipWA = ({
  namaKaryawan,
  jabatan,
  rekeningBank,
  hariHadir,
  catatan,
  bulan,
  tahun,
  urutan,
  tanggalKalkulasi,
  incomeList,
  deductionList,
  totalPenghasilan,
  totalPotongan,
  netGaji,
  terbilangTeks,
  lampiranPdf = true,
}) => {
  const blok = (isi) => "```\n" + isi + "\n```";

  const penghasilan = [
    ...incomeList.map((i) => baris(i.label, angka(i.value))),
    garis(),
    baris("TOTAL PENGHASILAN", `Rp${angka(totalPenghasilan)}`),
  ].join("\n");

  const potongan = [
    ...deductionList.map((i) => baris(i.label, angka(i.value))),
    garis(),
    baris("TOTAL POTONGAN", `Rp${angka(totalPotongan)}`),
  ].join("\n");

  const data = [
    dataBaris("Nama", namaKaryawan || "-"),
    dataBaris("Jabatan", jabatan || "KARYAWAN"),
    dataBaris("Rekening", rekeningBank || "-"),
    dataBaris("Absensi", `${hariHadir ?? "-"} Hari Hadir`),
  ].join("\n");

  return [
    `*${INFO_YAYASAN.nama}*`,
    INFO_YAYASAN.alamat,
    "━━━━━━━━━━━━━━━━━━━━",
    "*SLIP GAJI KARYAWAN*",
    `Periode   : ${periodeSlip(bulan, tahun)}`,
    `No. Slip  : ${nomorSlip(bulan, tahun, urutan)}`,
    "",
    "*DATA KARYAWAN*",
    blok(data),
    "",
    "*RINCIAN PENGHASILAN*",
    blok(penghasilan),
    "",
    "*POTONGAN*",
    blok(potongan),
    "",
    "━━━━━━━━━━━━━━━━━━━━",
    "*TOTAL DITERIMA (THP)*",
    `*Rp${angka(netGaji)}*`,
    `_Terbilang: ( ${terbilangTeks} Rupiah )_`,
    "━━━━━━━━━━━━━━━━━━━━",
    "",
    `*Catatan:* ${catatan || "-"}`,
    "",
    `${INFO_YAYASAN.kota}, ${tanggalSlip(tanggalKalkulasi)}`,
    `*${INFO_YAYASAN.penandatangan}*`,
    INFO_YAYASAN.namaPenandatangan,
    "",
    `_Slip gaji ini diterbitkan oleh Sistem Informasi Keuangan REP. ${lampiranPdf ? "Dokumen PDF resmi terlampir." : "Dokumen PDF resmi dapat diminta ke bagian keuangan."} Mohon disimpan sebagai arsip pribadi dan hubungi bagian keuangan bila terdapat ketidaksesuaian._`,
    "",
    "Terima kasih atas dedikasi dan kerja keras Anda.",
  ].join("\n");
};
