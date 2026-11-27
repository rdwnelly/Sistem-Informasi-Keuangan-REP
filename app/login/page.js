"use client";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { KUNCI_TAWARAN_PASANG } from "@/components/InstallPrompt";
import { Lock, Mail, AlertCircle, Eye, EyeOff } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [lihatSandi, setLihatSandi] = useState(false);
  const { login } = useAuth();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password);
      // Tawarkan pemasangan aplikasi sekali setelah login berhasil (ditampilkan oleh ClientLayout)
      try {
        sessionStorage.setItem(KUNCI_TAWARAN_PASANG, "1");
      } catch {}
      // Redirection otomatis ditangani oleh AuthContext
    } catch (err) {
      setError("Akses ditolak. Email atau password salah.");
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] flex flex-col md:items-center md:justify-center bg-[url('/papua_login_bg.png')] bg-cover bg-center">
      <div className="absolute inset-0 bg-papua-primary/80 backdrop-blur-[2px]"></div>

      {/* Identitas (bagian atas di HP) */}
      <div className="relative z-10 flex-1 md:flex-none flex flex-col items-center justify-center px-6 pt-[calc(env(safe-area-inset-top)+2rem)] pb-8 md:pb-6 text-center text-white">
        <img
          src="/logo.jpg"
          alt="Logo Sistem Informasi Keuangan REP"
          className="mb-4 w-24 h-24 md:w-28 md:h-28 object-contain bg-white rounded-3xl border-2 border-papua-accent/60 shadow-xl"
          onError={(e) => {
            e.target.style.display = "none";
          }}
        />
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-papua-accent">SIK-REP</p>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight mt-1">Sistem Informasi Keuangan</h1>
        <p className="text-sm text-white/75 mt-1">Yayasan Rumah Etnik Papua</p>
      </div>

      {/* Formulir: lembar bawah di HP, kartu di desktop */}
      <div className="relative z-10 w-full md:max-w-md bg-papua-bg md:bg-white/95 rounded-t-[2rem] md:rounded-3xl shadow-2xl px-6 pt-7 pb-[calc(env(safe-area-inset-bottom)+1.75rem)] md:p-8">
        <h2 className="font-serif text-xl font-bold text-papua-primary">Masuk</h2>
        <p className="text-sm text-papua-primary/60 mb-5">Gunakan akun manajemen yayasan.</p>

        {error && (
          <div className="mb-4 p-3.5 bg-papua-red/10 border border-papua-red/30 rounded-2xl flex items-start gap-3 text-papua-red-dark">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-papua-primary/70">Email</span>
            <span className="relative block">
              <Mail className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-papua-primary/40" />
              <input
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-papua-primary/15 bg-white text-base text-papua-primary outline-none focus:ring-2 focus:ring-papua-accent/50 focus:border-papua-accent"
                placeholder="admin@rumahetnikpapua.com"
              />
            </span>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-papua-primary/70">Kata Sandi</span>
            <span className="relative block">
              <Lock className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-papua-primary/40" />
              <input
                type={lihatSandi ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-12 pr-12 py-3.5 rounded-2xl border border-papua-primary/15 bg-white text-base text-papua-primary outline-none focus:ring-2 focus:ring-papua-accent/50 focus:border-papua-accent"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setLihatSandi((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 grid place-items-center w-10 h-10 rounded-xl text-papua-primary/50"
                aria-label={lihatSandi ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              >
                {lihatSandi ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-papua-accent hover:bg-papua-accent-dark hover:text-white text-papua-primary-dark py-3.5 rounded-2xl text-base font-bold transition-colors disabled:opacity-50 shadow-lg"
          >
            {loading ? "Memverifikasi..." : "Masuk ke Sistem"}
          </button>
        </form>
      </div>
    </div>
  );
}
