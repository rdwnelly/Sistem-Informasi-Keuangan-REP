"use client";
import { useState, useEffect, useCallback, useMemo } from "react";
import { collection, doc, getDoc, getDocs, query, setDoc, where } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { tambahJurnalDoubleEntry, hapusJurnalDoubleEntry } from "@/lib/firestore";
import { formatRupiah, getDaftarTahun, NAMA_BULAN, KATEGORI_AKUN, buatIdAkun, tanggalHariIni } from "@/lib/akuntansi";
import {
  PEMETAAN_BAWAAN,
  PEMETAAN_BIAYA_BAWAAN,
  KELOMPOK_BIAYA,
  LEWATI,
  LABEL_JENIS,
  susunBarisImpor,
  susunBarisBiaya,
  ringkasBiaya,
  statusBaris,
} from "@/lib/integrasiPos";
import {
  BentoGrid,
  Tile,
  TileHeader,
  StatTile,
  PageHeader,
  ActionChip,
  EmptyState,
  LoadingTile,
  StatusBanner,
  selectKelas,
} from "@/components/ui/Bento";
import {
  MonitorSmartphone,
  RefreshCw,
  ArrowDownToLine,
  CircleCheck,
  CircleAlert,
  Settings2,
  Wallet,
  TrendingUp,
  RotateCcw,
  HandCoins,
  Link2,
  AlertTriangle,
  Receipt,
  FileText,
} from "lucide-react";

const AKUN_PENDAPATAN = KATEGORI_AKUN.filter((k) => k.tipe === "Pendapatan").flatMap((k) => k.akun);
const AKUN_BIAYA = KATEGORI_AKUN.filter((k) => k.tipe === "Biaya").flatMap((k) => k.akun);
// Tujuan pemetaan biaya: akun biaya, PRIVE, persediaan/aset tetap, atau dilewati
const TUJUAN_BIAYA = [...AKUN_BIAYA, "PRIVE", "PERSEDIAAN TOKO", "PERALATAN & INVENTARIS"];

const WARNA_JENIS = {
  KAS: "bg-papua-green/10 text-papua-green-dark",
  PIUTANG: "bg-amber-100 text-amber-800",
  RETUR: "bg-papua-red/10 text-papua-red-dark",
  PELUNASAN: "bg-sky-100 text-sky-800",
  BIAYA: "bg-papua-red/10 text-papua-red-dark",
};

const rentangBulan = (bulan, tahun) => {
  const mm = String(bulan).padStart(2, "0");
  const akhirBulan = `${tahun}-${mm}-${String(new Date(tahun, bulan, 0).getDate()).padStart(2, "0")}`;
  const hariIni = tanggalHariIni();
  return { dari: `${tahun}-${mm}-01`, sampai: akhirBulan < hariIni ? akhirBulan : hariIni };
};

export default function IntegrasiKasirPage() {
  const now = new Date();
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [loading, setLoading] = useState(true);
  const [galat, setGalat] = useState(null); // { pesan, kode }
  const [rekap, setRekap] = useState(null);
  const [catatanImpor, setCatatanImpor] = useState({});
  const [jurnalManual, setJurnalManual] = useState({ jumlah: 0, total: 0, biayaJumlah: 0, biayaTotal: 0 });
  const [pemetaan, setPemetaan] = useState(PEMETAAN_BAWAAN);
  const [pemetaanBiaya, setPemetaanBiaya] = useState(PEMETAAN_BIAYA_BAWAAN);
  const [status, setStatus] = useState({ type: "", message: "" });
  const [proses, setProses] = useState(null); // { selesai, total }
  const [bukaPemetaan, setBukaPemetaan] = useState(false);

  const { dari, sampai } = rentangBulan(bulan, tahun);
  const masaDepan = dari > tanggalHariIni();

  const muatData = useCallback(async () => {
    setLoading(true);
    setGalat(null);
    const { dari: d, sampai: s } = rentangBulan(bulan, tahun);
    try {
      // 1. Pemetaan akun & catatan impor & jurnal manual (Firestore SIK-REP)
      const [snapPemetaan, snapImpor, snapJurnal] = await Promise.all([
        getDoc(doc(db, "pengaturan", "integrasi_pos")),
        getDocs(query(collection(db, "impor_pos"), where("tanggal", ">=", d), where("tanggal", "<=", s))),
        getDocs(query(collection(db, "jurnal"), where("tanggal", ">=", d), where("tanggal", "<=", s))),
      ]);
      if (snapPemetaan.exists()) {
        setPemetaan({ ...PEMETAAN_BAWAAN, ...(snapPemetaan.data().pemetaan || {}) });
        setPemetaanBiaya({ ...PEMETAAN_BIAYA_BAWAAN, ...(snapPemetaan.data().pemetaanBiaya || {}) });
      }
      const cat = {};
      snapImpor.forEach((x) => {
        cat[x.id] = x.data();
      });
      setCatatanImpor(cat);

      // Pendapatan yang dicatat manual pada periode yang sama (risiko tercatat ganda)
      let jumlah = 0;
      let total = 0;
      let biayaJumlah = 0;
      let biayaTotal = 0;
      snapJurnal.forEach((x) => {
        const j = x.data();
        // Jurnal dari kasir, posting gaji, dan panjar bukan pencatatan manual
        if (["pos", "gaji", "panjar"].includes(j.sumber)) return;
        if (AKUN_PENDAPATAN.includes(j.akunKredit?.nama)) {
          jumlah += 1;
          total += Number(j.nominal) || 0;
        }
        if (AKUN_BIAYA.includes(j.akunDebit?.nama)) {
          biayaJumlah += 1;
          biayaTotal += Number(j.nominal) || 0;
        }
      });
      setJurnalManual({ jumlah, total, biayaJumlah, biayaTotal });

      // 2. Rekap dari aplikasi kasir (lewat server SIK-REP)
      if (d > tanggalHariIni()) {
        setRekap({ hari: [] });
        return;
      }
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch(`/api/integrasi-pos?dari=${d}&sampai=${s}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRekap(null);
        setGalat({ pesan: data.error || `Gagal mengambil data kasir (HTTP ${res.status}).`, kode: data.kode });
        return;
      }
      setRekap(data);
    } catch (err) {
      setGalat({ pesan: `Gagal memuat data: ${err.message}` });
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun]);

  useEffect(() => {
    muatData();
  }, [muatData]);

  // ---------------- Ringkasan ----------------
  const ringkasan = useMemo(() => {
    const unit = new Map();
    let bersih = 0, kas = 0, piutang = 0, retur = 0, pelunasan = 0, transaksi = 0;
    (rekap?.hari || []).forEach((h) => {
      pelunasan += h.pelunasanPiutang?.total || 0;
      h.unit.forEach((u) => {
        bersih += u.bersih;
        kas += u.tunai + u.nonTunai;
        piutang += u.piutangBaru;
        retur += u.retur;
        transaksi += u.jumlahTransaksi;
        const x = unit.get(u.kode) || { kode: u.kode, label: u.label, bersih: 0, transaksi: 0 };
        x.bersih += u.bersih;
        x.transaksi += u.jumlahTransaksi;
        unit.set(u.kode, x);
      });
    });
    return { bersih, kas, piutang, retur, pelunasan, transaksi, unit: [...unit.values()].sort((a, b) => b.bersih - a.bersih) };
  }, [rekap]);

  const baris = useMemo(
    () =>
      statusBaris(
        [...susunBarisImpor(rekap?.hari || [], pemetaan), ...susunBarisBiaya(rekap?.pengeluaran || [], pemetaanBiaya)],
        catatanImpor,
      ),
    [rekap, pemetaan, pemetaanBiaya, catatanImpor],
  );
  const kelompokBiaya = useMemo(() => ringkasBiaya(rekap?.pengeluaran || [], pemetaanBiaya), [rekap, pemetaanBiaya]);
  const totalBiaya = kelompokBiaya.filter((k) => k.akun !== LEWATI).reduce((a, k) => a + k.jumlah, 0);
  const totalDilewati = kelompokBiaya.filter((k) => k.akun === LEWATI).reduce((a, k) => a + k.jumlah, 0);
  const belum = baris.filter((b) => b.status === "belum");
  const berubah = baris.filter((b) => b.status === "berubah");
  const sudah = baris.filter((b) => b.status === "sudah");

  const perTanggal = useMemo(() => {
    const m = new Map();
    baris.forEach((b) => {
      if (!m.has(b.tanggal)) m.set(b.tanggal, []);
      m.get(b.tanggal).push(b);
    });
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [baris]);

  // ---------------- Aksi impor ----------------
  const imporBaris = async (b) => {
    const res = await tambahJurnalDoubleEntry(b.tanggal, b.keterangan, buatIdAkun(b.debit), buatIdAkun(b.kredit), b.nominal, {
      sumber: "pos",
      sumberRef: { koleksi: "impor_pos", id: b.id, field: "jurnalId" },
      sumberData: {
        tanggal: b.tanggal,
        jenis: b.jenis,
        kodeUnit: b.kodeUnit,
        labelUnit: b.labelUnit,
        nominal: b.nominal,
        debit: b.debit,
        kredit: b.kredit,
        diimporPada: new Date().toISOString(),
        diimporOleh: auth.currentUser?.email || null,
      },
      tolakJikaSudahAda: true,
    });
    return res;
  };

  const sinkronBaris = async (b) => {
    if (b.catatan?.jurnalId) {
      const hapus = await hapusJurnalDoubleEntry(b.catatan.jurnalId, { hapusSumber: true });
      if (!hapus.success && !hapus.message.includes("tidak ditemukan")) return hapus;
    }
    if (b.nominal > 0) return imporBaris(b);
    return { success: true };
  };

  const jalankan = async (daftar, fungsi, judul) => {
    if (daftar.length === 0) return;
    setProses({ selesai: 0, total: daftar.length });
    const gagal = [];
    for (let i = 0; i < daftar.length; i++) {
      const r = await fungsi(daftar[i]);
      if (!r.success) gagal.push(`${daftar[i].keterangan}: ${r.message}`);
      setProses({ selesai: i + 1, total: daftar.length });
    }
    setProses(null);
    setStatus(
      gagal.length
        ? { type: "error", message: `${daftar.length - gagal.length} berhasil, ${gagal.length} gagal. ${gagal.slice(0, 3).join(" | ")}${gagal.some((g) => g.includes("tidak terdaftar")) ? " — Tekan Setup Akun di Jurnal Umum terlebih dahulu." : ""}` }
        : { type: "success", message: `${judul}: ${daftar.length} jurnal berhasil diproses.` },
    );
    muatData();
  };

  const imporSemua = () => {
    const biaya = belum.filter((b) => b.jenis === "BIAYA");
    const lain = belum.filter((b) => b.jenis !== "BIAYA");
    const rincian = [
      lain.length ? `${lain.length} jurnal penjualan/kas (${formatRupiah(lain.reduce((a, b) => a + b.nominal, 0))})` : "",
      biaya.length ? `${biaya.length} jurnal biaya operasional (${formatRupiah(biaya.reduce((a, b) => a + b.nominal, 0))})` : "",
    ]
      .filter(Boolean)
      .join(" dan ");
    const peringatan =
      (jurnalManual.jumlah
        ? `\n\nPERHATIAN: ada ${jurnalManual.jumlah} jurnal pendapatan manual (${formatRupiah(jurnalManual.total)}) di periode ini.`
        : "") +
      (jurnalManual.biayaJumlah
        ? `\n\nPERHATIAN: ada ${jurnalManual.biayaJumlah} jurnal biaya manual (${formatRupiah(jurnalManual.biayaTotal)}) di periode ini.`
        : "") +
      (jurnalManual.jumlah || jurnalManual.biayaJumlah ? "\nBila itu transaksi kasir yang sama, hasil impor akan tercatat ganda." : "");
    if (!window.confirm(`Impor ${rincian} dari kasir untuk ${NAMA_BULAN[bulan - 1]} ${tahun}?${peringatan}`)) return;
    jalankan(belum, imporBaris, "Impor kasir");
  };

  const sinkronSemua = () => {
    if (!window.confirm(`Sinkronkan ulang ${berubah.length} jurnal yang berubah? Jurnal lama dibatalkan lalu dibuat ulang sesuai data kasir terbaru.`)) return;
    jalankan(berubah, sinkronBaris, "Sinkronisasi ulang");
  };

  const simpanPemetaanBiaya = async (kode, akun) => {
    const baru = { ...pemetaanBiaya, [kode]: akun };
    setPemetaanBiaya(baru);
    try {
      await setDoc(doc(db, "pengaturan", "integrasi_pos"), { pemetaanBiaya: baru, diubahPada: new Date().toISOString() }, { merge: true });
    } catch (err) {
      setStatus({ type: "error", message: `Gagal menyimpan pemetaan biaya: ${err.message}` });
    }
  };

  const simpanPemetaan = async (kode, akun) => {
    const baru = { ...pemetaan, [kode]: akun };
    setPemetaan(baru);
    try {
      await setDoc(doc(db, "pengaturan", "integrasi_pos"), { pemetaan: baru, diubahPada: new Date().toISOString() }, { merge: true });
    } catch (err) {
      setStatus({ type: "error", message: `Gagal menyimpan pemetaan: ${err.message}` });
    }
  };

  const periodeLabel = `${NAMA_BULAN[bulan - 1]} ${tahun}`;
  const sibuk = loading || !!proses;

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title="Integrasi Kasir"
        subtitle={`Rekap otomatis dari aplikasi kasir per unit usaha · ${periodeLabel}`}
        icon={MonitorSmartphone}
        actions={
          <>
            <select value={bulan} onChange={(e) => setBulan(Number(e.target.value))} className={`${selectKelas} shrink-0`} aria-label="Bulan">
              {NAMA_BULAN.map((n, i) => (
                <option key={n} value={i + 1}>{n}</option>
              ))}
            </select>
            <select value={tahun} onChange={(e) => setTahun(Number(e.target.value))} className={`${selectKelas} shrink-0`} aria-label="Tahun">
              {getDaftarTahun(tahun).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <ActionChip icon={RefreshCw} onClick={muatData} disabled={sibuk}>
              Ambil Ulang
            </ActionChip>
            <ActionChip icon={ArrowDownToLine} variant="green" onClick={imporSemua} disabled={sibuk || belum.length === 0}>
              Impor ke Jurnal{belum.length ? ` (${belum.length})` : ""}
            </ActionChip>
            {berubah.length > 0 && (
              <ActionChip icon={RotateCcw} variant="accent" onClick={sinkronSemua} disabled={sibuk}>
                Sinkronkan Perubahan ({berubah.length})
              </ActionChip>
            )}
          </>
        }
      />

      <StatusBanner status={status} onClose={() => setStatus({ type: "", message: "" })} />
      {proses && (
        <div className="mb-4 rounded-2xl border border-papua-accent/40 bg-papua-accent/15 px-4 py-3 text-sm font-medium">
          Memproses jurnal {proses.selesai}/{proses.total}...
          <div className="mt-2 h-2 rounded-full bg-papua-primary/10 overflow-hidden">
            <div className="h-full bg-papua-green transition-all" style={{ width: `${(proses.selesai / proses.total) * 100}%` }} />
          </div>
        </div>
      )}

      <BentoGrid>
        {loading ? (
          <LoadingTile text="Mengambil rekap dari aplikasi kasir..." />
        ) : galat ? (
          <Tile size="full" tone={galat.kode === "BELUM_DIKONFIGURASI" ? "accentSoft" : "redSoft"}>
            <TileHeader icon={galat.kode === "BELUM_DIKONFIGURASI" ? Settings2 : CircleAlert} title={galat.kode === "BELUM_DIKONFIGURASI" ? "Integrasi belum disiapkan" : "Data kasir tidak dapat diambil"} />
            <p className="text-sm leading-relaxed">{galat.pesan}</p>
            {galat.kode === "BELUM_DIKONFIGURASI" && (
              <ol className="mt-3 space-y-1.5 text-sm list-decimal pl-5 opacity-85">
                <li>Di aplikasi kasir (rep-pos-app), pastikan <code>PORTAL_INTEGRATION_SECRET</code> dan kredensial Admin SDK sudah diisi.</li>
                <li>Di SIK-REP, isi <code>POS_API_URL</code> (alamat aplikasi kasir) dan <code>POS_INTEGRATION_SECRET</code> (nilai yang sama dengan secret kasir).</li>
                <li>Jalankan ulang server, lalu tekan Ambil Ulang.</li>
              </ol>
            )}
          </Tile>
        ) : masaDepan ? (
          <Tile size="full">
            <EmptyState icon={MonitorSmartphone} title="Periode ini belum berjalan" />
          </Tile>
        ) : (
          <>
            {/* Ringkasan */}
            <StatTile label="Pendapatan Bersih Kasir" value={formatRupiah(ringkasan.bersih)} hint={`${ringkasan.transaksi} transaksi · ${periodeLabel}`} tone="primary" size="md" icon={TrendingUp} />
            <StatTile label="Masuk KAS" value={formatRupiah(ringkasan.kas + ringkasan.pelunasan - ringkasan.retur)} hint="tunai, QRIS, transfer, pelunasan − retur" tone="greenSoft" size="xs" icon={Wallet} />
            <StatTile label="Piutang BON Baru" value={formatRupiah(ringkasan.piutang)} hint={`pelunasan ${formatRupiah(ringkasan.pelunasan)}`} tone="accentSoft" size="xs" icon={HandCoins} />
            <StatTile
              label="Biaya Operasional"
              value={formatRupiah(totalBiaya)}
              hint={`${(rekap?.pengeluaran || []).filter((p) => p.beritaAcara).length} baris Berita Acara${totalDilewati ? ` · ${formatRupiah(totalDilewati)} dilewati` : ""}`}
              tone="redSoft"
              size="xs"
              icon={Receipt}
            />
            <StatTile
              label={ringkasan.bersih - totalBiaya >= 0 ? "Laba Kasir" : "Rugi Kasir"}
              value={formatRupiah(ringkasan.bersih - totalBiaya)}
              hint="pendapatan bersih − biaya yang diimpor"
              tone={ringkasan.bersih - totalBiaya >= 0 ? "green" : "red"}
              size="xs"
              icon={TrendingUp}
            />
            <Tile size="md" tone={belum.length || berubah.length ? "soft" : "greenSoft"}>
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-75 mb-3">Status Impor ke Jurnal</p>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { n: sudah.length, t: "Sudah", k: "text-papua-green-dark" },
                  { n: belum.length, t: "Belum", k: "text-papua-primary" },
                  { n: berubah.length, t: "Berubah", k: "text-amber-700" },
                ].map((x) => (
                  <div key={x.t} className="rounded-2xl bg-white/70 py-2">
                    <p className={`text-2xl font-extrabold ${x.k}`}>{x.n}</p>
                    <p className="text-[11px] font-semibold opacity-70">{x.t}</p>
                  </div>
                ))}
              </div>
            </Tile>

            {/* Peringatan pencatatan ganda */}
            {(jurnalManual.jumlah > 0 || jurnalManual.biayaJumlah > 0) && (
              <Tile size="full" tone="accentSoft">
                <div className="flex gap-3">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="text-sm leading-relaxed">
                    <p className="font-bold">
                      Ada pencatatan manual di {periodeLabel}:
                      {jurnalManual.jumlah > 0 && ` ${jurnalManual.jumlah} jurnal pendapatan (${formatRupiah(jurnalManual.total)})`}
                      {jurnalManual.jumlah > 0 && jurnalManual.biayaJumlah > 0 && " dan"}
                      {jurnalManual.biayaJumlah > 0 && ` ${jurnalManual.biayaJumlah} jurnal biaya (${formatRupiah(jurnalManual.biayaTotal)})`}.
                    </p>
                    <p className="opacity-80">
                      Bila itu transaksi yang sama dengan data kasir/Berita Acara, jangan impor periode ini — atau batalkan dulu jurnal
                      manualnya di Jurnal Umum — agar tidak tercatat dua kali.
                    </p>
                  </div>
                </div>
              </Tile>
            )}

            {/* Per unit usaha */}
            {ringkasan.unit.length === 0 ? (
              <Tile size="full">
                <EmptyState icon={MonitorSmartphone} title="Belum ada transaksi kasir pada periode ini" />
              </Tile>
            ) : (
              ringkasan.unit.map((u, i) => (
                <Tile key={u.kode} size={i === 0 ? "sm" : "xs"} tone={i === 0 ? "accent" : "default"}>
                  <div className="flex h-full flex-col justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider opacity-75 leading-tight">{u.label}</p>
                    <div>
                      <p className={`${formatRupiah(u.bersih).length > 15 ? "text-base" : "text-xl"} font-extrabold`}>{formatRupiah(u.bersih)}</p>
                      <p className="text-[11px] opacity-70 mt-0.5">
                        {u.transaksi} transaksi · {ringkasan.bersih > 0 ? Math.round((u.bersih / ringkasan.bersih) * 100) : 0}%
                      </p>
                      <p className="text-[11px] mt-1 flex items-center gap-1 opacity-80">
                        <Link2 className="w-3 h-3 shrink-0" /> <span className="truncate">{pemetaan[u.kode] || PEMETAAN_BAWAAN.LAINNYA}</span>
                      </p>
                    </div>
                  </div>
                </Tile>
              ))
            )}

            {/* Biaya operasional per kelompok */}
            <Tile size="full" padded={false}>
              <div className="p-4 md:p-5 pb-2">
                <TileHeader
                  icon={FileText}
                  title="Biaya Operasional dari Kasir"
                  subtitle="Rincian Pengeluaran Operasional Berita Acara & kas keluar kasir, dikelompokkan ke akun biaya"
                  className="mb-0"
                />
              </div>
              {kelompokBiaya.length === 0 ? (
                <EmptyState icon={Receipt} title="Belum ada kas keluar di kasir pada periode ini" />
              ) : (
                <ul className="divide-y divide-papua-primary/5">
                  {kelompokBiaya.map((k) => (
                    <li key={k.kode} className="flex items-center gap-3 px-4 md:px-5 py-3">
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-semibold ${k.akun === LEWATI ? "text-papua-primary/50" : ""}`}>{k.label}</p>
                        <p className="text-[11px] text-papua-primary/55">
                          {k.baris} baris{k.beritaAcara ? ` · ${k.beritaAcara} dari Berita Acara` : ""} ·{" "}
                          {k.akun === LEWATI ? (
                            <span className="font-semibold text-amber-700">tidak diimpor</span>
                          ) : (
                            <>D {k.akun}</>
                          )}
                        </p>
                      </div>
                      <span className={`text-sm font-bold whitespace-nowrap ${k.akun === LEWATI ? "line-through text-papua-primary/40" : ""}`}>
                        {formatRupiah(k.jumlah)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {kelompokBiaya.some((k) => k.akun === LEWATI) && (
                <p className="px-4 md:px-5 py-3 text-[11px] leading-relaxed bg-papua-primary/5 text-papua-primary/70">
                  Gaji & Upah dan Panjar tidak diimpor karena sudah dicatat lewat Rekapan Gaji dan Catatan Panjar SIK-REP; refund retur sudah
                  mengurangi pendapatan. Ubah di Pemetaan bila yayasan memilih mencatatnya dari kasir.
                </p>
              )}
            </Tile>

            {/* Pemetaan akun */}
            <Tile size="full" tone="soft">
              <button type="button" onClick={() => setBukaPemetaan((v) => !v)} className="w-full text-left">
                <TileHeader
                  icon={Settings2}
                  title="Pemetaan Akun Kasir"
                  subtitle="Unit usaha → akun pendapatan, kelompok biaya → akun biaya"
                  className="mb-0"
                  action={<span className="text-xs font-bold opacity-60">{bukaPemetaan ? "Tutup" : "Ubah"}</span>}
                />
              </button>
              {bukaPemetaan && (
                <div className="mt-4 grid gap-2 md:grid-cols-2">
                  <p className="md:col-span-2 text-[11px] font-bold uppercase tracking-wider opacity-60">Unit Usaha → Akun Pendapatan</p>
                  {(rekap?.unitUsaha || Object.keys(PEMETAAN_BAWAAN).map((k) => ({ kode: k, label: k }))).map((u) => (
                    <label key={u.kode} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3 border border-papua-primary/10">
                      <span className="text-sm font-semibold">{u.label}</span>
                      <select value={pemetaan[u.kode] || PEMETAAN_BAWAAN.LAINNYA} onChange={(e) => simpanPemetaan(u.kode, e.target.value)} className={`${selectKelas} max-w-[60%]`}>
                        {AKUN_PENDAPATAN.map((a) => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <p className="md:col-span-2 mt-3 text-[11px] font-bold uppercase tracking-wider opacity-60">Kelompok Biaya → Akun Biaya</p>
                  {Object.entries(KELOMPOK_BIAYA).map(([kode, k]) => (
                    <label key={kode} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3 border border-papua-primary/10">
                      <span className="text-sm font-semibold">{k.label}</span>
                      <select
                        value={pemetaanBiaya[kode] ?? k.akun}
                        onChange={(e) => simpanPemetaanBiaya(kode, e.target.value)}
                        className={`${selectKelas} max-w-[60%]`}
                      >
                        <option value={LEWATI}>— Jangan impor —</option>
                        {TUJUAN_BIAYA.map((a) => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <p className="md:col-span-2 text-xs opacity-70">
                    Perubahan pemetaan menandai jurnal yang sudah diimpor sebagai &quot;Berubah&quot;; tekan Sinkronkan Perubahan untuk menerapkannya.
                    Akun baru (mis. Pendapatan Paket Edukasi) dibuat lewat tombol Setup Akun di Jurnal Umum.
                  </p>
                </div>
              )}
            </Tile>

            {/* Rincian harian */}
            {perTanggal.length > 0 && (
              <Tile size="full" padded={false}>
                <div className="p-4 md:p-5 pb-2">
                  <TileHeader icon={ArrowDownToLine} title="Rincian Jurnal per Hari" subtitle="Setiap baris menjadi satu jurnal di Jurnal Umum" className="mb-0" />
                </div>
                <div className="divide-y divide-papua-primary/10">
                  {perTanggal.map(([tgl, daftar]) => (
                    <section key={tgl}>
                      <div className="flex items-center justify-between bg-papua-primary/5 px-4 md:px-5 py-2">
                        <p className="text-xs font-bold uppercase tracking-wider">
                          {new Date(`${tgl}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}
                        </p>
                        <p className="text-xs font-semibold opacity-60">{daftar.length} jurnal</p>
                      </div>
                      <ul className="divide-y divide-papua-primary/5">
                        {daftar.map((b) => (
                          <li key={b.id} className="flex items-center gap-3 px-4 md:px-5 py-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${WARNA_JENIS[b.jenis] || ""}`}>{LABEL_JENIS[b.jenis] || b.jenis}</span>
                                <span className="text-sm font-semibold truncate">{b.labelUnit}</span>
                              </div>
                              <p className="text-[11px] text-papua-primary/55 mt-0.5 truncate">
                                D {b.debit} · K {b.kredit}
                              </p>
                              {b.status === "berubah" && b.catatan && (
                                <p className="text-[11px] text-amber-700 mt-0.5">Tercatat {formatRupiah(b.catatan.nominal)} → kasir sekarang {formatRupiah(b.nominal)}</p>
                              )}
                            </div>
                            <span className="text-sm font-bold whitespace-nowrap">{formatRupiah(b.nominal)}</span>
                            {b.status === "sudah" ? (
                              <span className="grid place-items-center w-9 h-9 text-papua-green" title="Sudah di Jurnal Umum">
                                <CircleCheck className="w-5 h-5" />
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={sibuk}
                                onClick={() => jalankan([b], b.status === "berubah" ? sinkronBaris : imporBaris, b.status === "berubah" ? "Sinkronisasi" : "Impor")}
                                className={`shrink-0 grid place-items-center w-9 h-9 rounded-xl disabled:opacity-40 ${b.status === "berubah" ? "bg-amber-100 text-amber-800" : "bg-papua-green text-white"}`}
                                title={b.status === "berubah" ? "Sinkronkan ulang" : "Impor ke jurnal"}
                                aria-label={b.status === "berubah" ? `Sinkronkan ${b.keterangan}` : `Impor ${b.keterangan}`}
                              >
                                {b.status === "berubah" ? <RotateCcw className="w-4 h-4" /> : <ArrowDownToLine className="w-4 h-4" />}
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              </Tile>
            )}

            <Tile size="full" tone="soft">
              <p className="text-xs leading-relaxed opacity-75">
                <b>Cara kerja:</b> penjualan yang dibayar di hari yang sama dicatat Debit KAS / Kredit pendapatan unit; penjualan BON dicatat
                ke PIUTANG USAHA; cicilan BON di hari berikutnya dicatat Debit KAS / Kredit PIUTANG USAHA; retur mengurangi pendapatan dan
                KAS; biaya operasional Berita Acara dan kas keluar kasir dicatat Debit akun biaya / Kredit KAS (satu jurnal per baris). Angka dihitung dari aplikasi kasir dengan pemetaan kategori yang sama seperti Laporan Bulanan kasir, dan setiap baris
                hanya bisa diimpor sekali.
              </p>
            </Tile>
          </>
        )}
      </BentoGrid>
    </div>
  );
}
