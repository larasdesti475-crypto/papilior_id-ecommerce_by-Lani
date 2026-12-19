// =====================================================================
//  KONFIGURASI papilior_id — isi bagian ini sesuai PANDUAN-SETUP.md
//  Semua nilai di file ini AMAN untuk dipublikasikan (memang untuk website).
//  JANGAN pernah menaruh "service_role key" atau "Midtrans Server Key" di sini!
// =====================================================================
window.PAPILIOR_CONFIG = {
  // Supabase → Project Settings → API (atau tombol "Connect")
  SUPABASE_URL: "https://gepzdjitneoimkxwolgj.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_iDdBcohFnxgRGO0JfzPW9w_wj0uyyaY",

  // Midtrans → Settings → Access Keys → "Client Key" (boleh dikosongkan dulu)
  MIDTRANS_CLIENT_KEY: "",
  // false = Sandbox (uji coba), true = mode asli (setelah akun Midtrans diverifikasi)
  MIDTRANS_PRODUCTION: false,
};
