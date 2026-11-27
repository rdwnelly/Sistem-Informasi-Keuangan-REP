"use client";
import { NAMA_BULAN, getDaftarTahun } from "@/lib/akuntansi";
import { Segmented, selectKelas } from "@/components/ui/Bento";

/**
 * Filter periode laporan yang ramah HP: segmen Bulanan/Tahunan/Semua + pilihan bulan & tahun.
 */
export default function FilterPeriode({ filterTipe, setFilterTipe, bulan, setBulan, tahun, setTahun, className = "" }) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <Segmented
        value={filterTipe}
        onChange={setFilterTipe}
        options={[
          { value: "bulanan", label: "Bulanan" },
          { value: "tahunan", label: "Tahunan" },
          { value: "semua", label: "Semua" },
        ]}
      />
      {filterTipe === "bulanan" && (
        <select value={bulan} onChange={(e) => setBulan(Number(e.target.value))} className={selectKelas} aria-label="Bulan">
          {NAMA_BULAN.map((nama, idx) => (
            <option key={nama} value={idx + 1}>
              {nama}
            </option>
          ))}
        </select>
      )}
      {filterTipe !== "semua" && (
        <select value={tahun} onChange={(e) => setTahun(Number(e.target.value))} className={selectKelas} aria-label="Tahun">
          {getDaftarTahun(tahun).map((thn) => (
            <option key={thn} value={thn}>
              {thn}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
