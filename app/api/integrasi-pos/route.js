export const dynamic = "force-dynamic";

/**
 * Proxy aman ke aplikasi kasir (rep-pos-app) untuk mengambil rekap pendapatan per unit usaha.
 *
 * GET /api/integrasi-pos?dari=YYYY-MM-DD&sampai=YYYY-MM-DD
 *   Header: Authorization: Bearer <Firebase ID token pengguna SIK-REP>
 *
 * Konfigurasi server (.env.local / Vercel):
 *   POS_API_URL            alamat aplikasi kasir, mis. https://kasir-rep.vercel.app
 *   POS_INTEGRATION_SECRET sama dengan PORTAL_INTEGRATION_SECRET di aplikasi kasir (min. 32 karakter)
 * Secret hanya dipakai di server ini dan tidak pernah dikirim ke peramban.
 */

const POLA_HARI = /^\d{4}-\d{2}-\d{2}$/;

const galat = (pesan, status = 500, extra = {}) => Response.json({ error: pesan, ...extra }, { status });

// Verifikasi token login Firebase melalui Identity Toolkit (tanpa Admin SDK)
const verifikasiLogin = async (request) => {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const firebaseKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!token || !firebaseKey) return null;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.users?.[0] || null;
  } catch {
    return null;
  }
};

export async function GET(request) {
  if (!(await verifikasiLogin(request))) return galat("Sesi login tidak valid. Silakan login ulang.", 401);

  const baseUrl = (process.env.POS_API_URL || "").replace(/\/$/, "");
  const secret = (process.env.POS_INTEGRATION_SECRET || "").trim();
  if (!baseUrl || secret.length < 32) {
    return galat(
      "Integrasi kasir belum dikonfigurasi. Isi POS_API_URL dan POS_INTEGRATION_SECRET (min. 32 karakter) di pengaturan server SIK-REP.",
      503,
      { kode: "BELUM_DIKONFIGURASI" },
    );
  }

  const params = new URL(request.url).searchParams;
  const dari = params.get("dari") || "";
  const sampai = params.get("sampai") || "";
  if (!POLA_HARI.test(dari) || !POLA_HARI.test(sampai)) return galat("Parameter dari/sampai wajib berformat YYYY-MM-DD.", 400);

  try {
    const res = await fetch(`${baseUrl}/api/portal/rekap-keuangan?dari=${dari}&sampai=${sampai}`, {
      headers: { Authorization: `Bearer ${secret}`, Accept: "application/json" },
      signal: AbortSignal.timeout(30000),
      cache: "no-store",
    });
    const teks = await res.text();
    let data;
    try {
      data = JSON.parse(teks);
    } catch {
      return galat(`Aplikasi kasir mengembalikan respons tidak dikenal (HTTP ${res.status}). Periksa POS_API_URL.`, 502);
    }
    if (res.status === 401) return galat("Secret integrasi ditolak aplikasi kasir. Samakan POS_INTEGRATION_SECRET dengan PORTAL_INTEGRATION_SECRET di aplikasi kasir.", 502);
    if (!res.ok) return galat(data?.error || `Aplikasi kasir gagal merespons (HTTP ${res.status}).`, 502);
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const m = error?.message || "";
    const pesan =
      error?.name === "TimeoutError"
        ? "Aplikasi kasir tidak merespons (timeout)."
        : m.includes("fetch failed") || m.includes("ECONNREFUSED")
          ? "Aplikasi kasir tidak dapat dihubungi. Pastikan POS_API_URL benar dan aplikasi kasir sedang berjalan."
          : `Gagal menghubungi aplikasi kasir: ${m}`;
    return galat(pesan, 502);
  }
}
