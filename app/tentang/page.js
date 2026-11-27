"use client";
import { Building2, MapPin, Globe, CheckCircle2, Server, Users, Smartphone } from "lucide-react";
import { BentoGrid, Tile, TileHeader, PageHeader } from "@/components/ui/Bento";

const EKOSISTEM = [
  {
    judul: "Sistem Manajemen Reservasi Homestay",
    isi: "Mengelola ketersediaan kamar, riwayat tamu, dan layanan hospitality yang terintegrasi.",
  },
  {
    judul: "Sistem Informasi Keuangan (SIK-REP)",
    isi: "Memastikan pencatatan akuntansi, buku besar, dan laba-rugi berjalan secara real-time dan akurat.",
  },
  {
    judul: "Operasional Manajemen Gudang (OMG)",
    isi: "Mengelola rantai pasok (supply chain) suvenir kerajinan tangan lokal dan bahan baku unit bisnis.",
  },
];

const PENGURUS = [
  { inisial: "FB", nama: "Fricky Mosche Burdam", jabatan: "Ketua Pembina Yayasan" },
  { inisial: "MW", nama: "Mitshi Wanma", jabatan: "Ketua Pengurus / Pimpinan REP" },
];

export default function TentangPage() {
  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader title="Tentang Aplikasi" subtitle="Sistem Informasi Keuangan & Operasional (SIK-REP)" icon={Building2} />

      <BentoGrid>
        {/* Profil yayasan */}
        <Tile size="lg" rows={2} tone="primary">
          <div className="flex h-full flex-col gap-4">
            <div className="flex items-center gap-3">
              <img src="/logo.jpg" alt="Logo REP" className="w-14 h-14 rounded-2xl object-contain bg-white border-2 border-papua-accent/60" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-papua-accent">Yayasan</p>
                <h2 className="text-xl font-bold leading-tight">Rumah Etnik Papua (REP)</h2>
              </div>
            </div>
            <p className="text-sm text-white/85 leading-relaxed">
              Kami didirikan dengan visi luhur untuk menjadi pusat wisata budaya dan edukasi Papua yang berkelanjutan, serta menjadi
              motor penggerak pelestarian budaya dan pemberdayaan masyarakat asli Papua.
            </p>
            <p className="text-sm text-white/85 leading-relaxed">
              Sebagai wujud nyata pelestarian adat istiadat, REP menghadirkan pengalaman autentik melalui berbagai fasilitas unggulan,
              seperti wisata arsitektur rumah tradisional, Museum Budaya Mini, penyewaan pakaian adat, sajian kuliner khas di{" "}
              <b className="text-papua-accent">Yaswar Cafe</b>, atraksi seni pertunjukan, hingga fasilitas akomodasi{" "}
              <b className="text-papua-accent">Homestay</b> bernuansa etnik Papua.
            </p>
          </div>
        </Tile>

        <Tile size="side" tone="accent">
          <MapPin className="w-6 h-6 mb-3" />
          <p className="text-[11px] font-bold uppercase tracking-wider opacity-75">Alamat</p>
          <p className="font-bold leading-snug mt-1">Jalan Baru Aimas – Klamono Km. 21, Kabupaten Sorong, Papua Barat Daya</p>
        </Tile>

        <Tile size="side" tone="soft">
          <TileHeader icon={Users} title="Susunan Pengurus" />
          <ul className="space-y-2.5">
            {PENGURUS.map((p) => (
              <li key={p.nama} className="flex items-center gap-3">
                <span className="grid place-items-center w-11 h-11 rounded-2xl bg-papua-primary text-papua-accent font-black text-sm shrink-0">
                  {p.inisial}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold">{p.nama}</p>
                  <p className="text-xs text-papua-primary/60">{p.jabatan}</p>
                </div>
              </li>
            ))}
          </ul>
        </Tile>

        <Tile size="lg">
          <TileHeader icon={Globe} title="Misi Digitalisasi" subtitle="Tata kelola yang efisien, transparan, dan profesional" />
          <ul className="grid gap-3 md:grid-cols-3">
            {EKOSISTEM.map((e) => (
              <li key={e.judul} className="rounded-2xl bg-papua-primary/5 p-3.5">
                <CheckCircle2 className="w-5 h-5 text-papua-green mb-2" />
                <p className="text-sm font-bold leading-snug">{e.judul}</p>
                <p className="text-xs text-papua-primary/65 mt-1 leading-relaxed">{e.isi}</p>
              </li>
            ))}
          </ul>
        </Tile>

        <Tile size="xs" tone="green">
          <Server className="w-6 h-6 mb-3" />
          <p className="text-sm font-bold leading-snug">Cloud Serverless</p>
          <p className="text-xs text-white/80 mt-1">Data aman tersimpan di cloud</p>
        </Tile>
        <Tile size="xs" tone="dark">
          <Smartphone className="w-6 h-6 mb-3 text-papua-accent" />
          <p className="text-sm font-bold leading-snug">Aplikasi HP (PWA)</p>
          <p className="text-xs text-white/70 mt-1">Bisa dipasang di layar utama</p>
        </Tile>

        <Tile size="full" tone="soft" className="text-center">
          <p className="text-xs text-papua-primary/60">Sistem Informasi Keuangan & Operasional Yayasan Rumah Etnik Papua</p>
        </Tile>
      </BentoGrid>
    </div>
  );
}
