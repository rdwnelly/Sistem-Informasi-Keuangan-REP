import { db, auth } from "@/lib/firebase";
import {
  doc,
  collection,
  runTransaction,
  serverTimestamp,
  deleteField,
} from "firebase/firestore";
import { efekMutasi } from "@/lib/akuntansi";

const penggunaAktif = () => auth.currentUser?.email || null;

/**
 * ============================================================================
 * FUNGSI 1: TAMBAH JURNAL (DOUBLE-ENTRY BOOKKEEPING)
 * ============================================================================
 * Mencatat transaksi rutin REP (contoh: Kas bertambah, Pendapatan Yaswar Cafe bertambah).
 * Sistem akan memvalidasi dan memastikan persamaan akuntansi tetap seimbang.
 *
 * opsi.sumber     : asal jurnal ("manual" | "panjar" | "gaji")
 * opsi.sumberRef  : { koleksi, id, field } dokumen asal yang menyimpan ID jurnal ini.
 *                   Field pada dokumen tersebut diisi ID jurnal di transaksi yang sama.
 * opsi.sumberData : bila diisi, dokumen asal DIBUAT (bukan diperbarui) dengan data ini.
 * opsi.sumberUpdate : field tambahan yang ikut diperbarui pada dokumen asal.
 * opsi.tolakJikaSudahAda : batalkan bila dokumen asal sudah tertaut ke jurnal (cegah impor ganda).
 */
export const tambahJurnalDoubleEntry = async (
  tanggal,
  keterangan,
  akunDebitId,
  akunKreditId,
  nominal,
  opsi = {},
) => {
  const { sumber = "manual", sumberRef = null, sumberData = null, sumberUpdate = null, tolakJikaSudahAda = false } = opsi;
  try {
    if (!(Number(nominal) > 0)) {
      throw new Error("Nominal transaksi harus lebih besar dari 0.");
    }
    if (akunDebitId === akunKreditId) {
      throw new Error("Akun Debit dan Kredit tidak boleh sama.");
    }

    let jurnalId = null;
    await runTransaction(db, async (transaction) => {
      const debitRef = doc(db, "akun", akunDebitId);
      const kreditRef = doc(db, "akun", akunKreditId);

      const debitDoc = await transaction.get(debitRef);
      const kreditDoc = await transaction.get(kreditRef);

      // Validasi ketat dengan pesan error spesifik
      if (!debitDoc.exists()) {
        throw new Error(
          `Sistem menemukan error: Akun Debit dengan ID '${akunDebitId}' tidak terdaftar di database. Silakan klik tombol 'Setup Akun' terlebih dahulu.`,
        );
      }
      if (!kreditDoc.exists()) {
        throw new Error(
          `Sistem menemukan error: Akun Kredit dengan ID '${akunKreditId}' tidak terdaftar di database. Silakan klik tombol 'Setup Akun' terlebih dahulu.`,
        );
      }

      // Cegah impor ganda: dokumen asal yang sudah punya jurnal tidak boleh dijurnal lagi
      if (sumberRef && tolakJikaSudahAda) {
        const asalSnap = await transaction.get(doc(db, sumberRef.koleksi, sumberRef.id));
        if (asalSnap.exists() && asalSnap.data()?.[sumberRef.field]) {
          throw new Error("Data ini sudah pernah diimpor ke Jurnal Umum.");
        }
      }

      const debitData = debitDoc.data();
      const kreditData = kreditDoc.data();

      // Kalkulasi saldo memakai aturan saldo normal yang sama dengan laporan
      const saldoDebitBaru =
        (debitData.saldo || 0) + efekMutasi(debitData.tipe, debitData.nama, "debit", nominal);
      const saldoKreditBaru =
        (kreditData.saldo || 0) + efekMutasi(kreditData.tipe, kreditData.nama, "kredit", nominal);

      // Eksekusi update saldo secara atomik
      transaction.update(debitRef, { saldo: saldoDebitBaru });
      transaction.update(kreditRef, { saldo: saldoKreditBaru });

      // Catat ke riwayat Jurnal
      const jurnalRef = doc(collection(db, "jurnal"));
      jurnalId = jurnalRef.id;
      transaction.set(jurnalRef, {
        tanggal,
        keterangan,
        nominal,
        akunDebit: { id: akunDebitId, nama: debitData.nama },
        akunKredit: { id: akunKreditId, nama: kreditData.nama },
        isSingleEntry: false,
        sumber,
        ...(sumberRef ? { sumberRef } : {}),
        dibuatOleh: penggunaAktif(),
        timestamp: serverTimestamp(),
      });

      // Tautkan dokumen asal (panjar / gaji) di transaksi yang sama
      if (sumberRef) {
        const asalRef = doc(db, sumberRef.koleksi, sumberRef.id);
        if (sumberData) {
          transaction.set(asalRef, { ...sumberData, [sumberRef.field]: jurnalRef.id });
        } else {
          transaction.update(asalRef, { ...(sumberUpdate || {}), [sumberRef.field]: jurnalRef.id });
        }
      }
    });

    return {
      success: true,
      jurnalId,
      message: "Transaksi berhasil dicatat dan Buku Besar telah diperbarui.",
    };
  } catch (error) {
    console.error("Gagal menambah jurnal: ", error);
    return { success: false, message: error.message };
  }
};

/**
 * ============================================================================
 * FUNGSI 2: INPUT SALDO AWAL (SINGLE-ENTRY)
 * ============================================================================
 * Khusus untuk memasukkan sisa saldo awal KAS/Aset tanpa memerlukan akun
 * penyeimbang (Bypass Double-Entry). Di laporan, selisihnya otomatis
 * diseimbangkan oleh akun virtual "Ekuitas Saldo Awal".
 */
export const setSaldoAwalSingleEntry = async (
  tanggal,
  keterangan,
  akunId,
  jenis,
  nominal,
) => {
  try {
    if (!(Number(nominal) > 0)) {
      throw new Error("Nominal saldo awal harus lebih besar dari 0.");
    }
    await runTransaction(db, async (transaction) => {
      const akunRef = doc(db, "akun", akunId);
      const akunDoc = await transaction.get(akunRef);

      if (!akunDoc.exists()) {
        throw new Error(
          `Sistem menemukan error: Akun dengan ID '${akunId}' tidak ditemukan di database.`,
        );
      }

      const akunData = akunDoc.data();
      const saldoBaru =
        (akunData.saldo || 0) + efekMutasi(akunData.tipe, akunData.nama, jenis, nominal);

      // Eksekusi pembaruan saldo
      transaction.update(akunRef, { saldo: saldoBaru });

      // Catat ke jurnal sebagai Single-Entry (salah satu sisi di-set null)
      const jurnalRef = doc(collection(db, "jurnal"));
      transaction.set(jurnalRef, {
        tanggal,
        keterangan,
        nominal,
        akunDebit:
          jenis === "debit" ? { id: akunId, nama: akunData.nama } : null,
        akunKredit:
          jenis === "kredit" ? { id: akunId, nama: akunData.nama } : null,
        isSingleEntry: true,
        sumber: "saldo_awal",
        dibuatOleh: penggunaAktif(),
        timestamp: serverTimestamp(),
      });
    });

    return {
      success: true,
      message: "Saldo awal berhasil disimpan (Metode Single-Entry).",
    };
  } catch (error) {
    console.error("Gagal menyimpan saldo awal: ", error);
    return { success: false, message: error.message };
  }
};

/**
 * ============================================================================
 * FUNGSI 3: HAPUS JURNAL & REVERSAL SALDO
 * ============================================================================
 * Membatalkan transaksi. Mendukung identifikasi cerdas antara riwayat transaksi
 * Double-Entry biasa atau Single-Entry, lalu mengembalikan saldonya secara presisi.
 *
 * Bila jurnal berasal dari panjar/gaji (memiliki sumberRef), tautan pada dokumen
 * asal ikut dilepas. opsi.hapusSumber = true akan menghapus dokumen asal sekalian.
 */
export const hapusJurnalDoubleEntry = async (jurnalId, opsi = {}) => {
  const { hapusSumber = false } = opsi;
  try {
    await runTransaction(db, async (transaction) => {
      // ---------------- FASE BACA (semua read sebelum write) ----------------
      const jurnalRef = doc(db, "jurnal", jurnalId);
      const jurnalDoc = await transaction.get(jurnalRef);

      if (!jurnalDoc.exists()) {
        throw new Error(
          "Sistem menemukan error: Dokumen transaksi tidak ditemukan.",
        );
      }

      const dataJurnal = jurnalDoc.data();
      const nominal = dataJurnal.nominal;

      const sisi = [];
      if (dataJurnal.akunDebit) sisi.push({ posisi: "debit", akun: dataJurnal.akunDebit });
      if (dataJurnal.akunKredit) sisi.push({ posisi: "kredit", akun: dataJurnal.akunKredit });

      const snapAkun = [];
      for (const s of sisi) {
        const ref = doc(db, "akun", s.akun.id);
        const snap = await transaction.get(ref);
        if (!snap.exists()) {
          throw new Error(
            `Sistem menemukan error: Akun ${s.posisi === "debit" ? "Debit" : "Kredit"} '${s.akun.id}' sudah tidak ada di database.`,
          );
        }
        snapAkun.push({ ...s, ref, data: snap.data() });
      }

      let asalRef = null;
      let asalAda = false;
      if (dataJurnal.sumberRef?.koleksi && dataJurnal.sumberRef?.id) {
        asalRef = doc(db, dataJurnal.sumberRef.koleksi, dataJurnal.sumberRef.id);
        asalAda = (await transaction.get(asalRef)).exists();
      }

      // ---------------- FASE TULIS ----------------
      // Pembalikan (reversal): kurangi efek mutasi semula pada setiap sisi
      for (const s of snapAkun) {
        const saldoBaru =
          (s.data.saldo || 0) - efekMutasi(s.data.tipe, s.data.nama, s.posisi, nominal);
        transaction.update(s.ref, { saldo: saldoBaru });
      }

      if (asalRef && asalAda) {
        if (hapusSumber) transaction.delete(asalRef);
        else transaction.update(asalRef, { [dataJurnal.sumberRef.field]: deleteField() });
      }

      transaction.delete(jurnalRef);
    });

    return {
      success: true,
      message:
        "Transaksi berhasil dibatalkan dan saldo telah dikembalikan dengan presisi.",
    };
  } catch (error) {
    console.error("Gagal membatalkan jurnal: ", error);
    return { success: false, message: error.message };
  }
};
