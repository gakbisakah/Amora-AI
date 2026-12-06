# Amora — Inovasi Layanan Publik Pra-Forensik KBGO (SDG 16)

Platform web *pre-forensic civic tech* untuk menjembatani korban Kekerasan Berbasis Gender Online (KBGO) dengan institusi pelayanan publik hukum (**UPTD PPA / SAPA 129, Aduan Konten Komdigi, LBH, dan Unit Siber Polri**) secara aman, transparan, dan efisien.

Seluruh perhitungan hash **SHA-256**, tanda tangan digital **ECDSA P-256**, **Manifes JSON**, dan **Laporan PDF Pra-Forensik** dilakukan **100% lokal di peramban**—berkas bukti asli tidak pernah diunggah ke server.

## Fitur Utama
1. **Brankas Bukti Lokal & Segel OpenTimestamps (`Vault.jsx`)** — Sidik jari SHA-256, tanda tangan ECDSA P-256, Manifes bergaya C2PA, segel waktu blockchain Bitcoin (`.ots`), dan cetak dokumen PDF siap lampir ke layanan publik.
2. **Verifikator Integritas Terbuka (`Verifier.jsx`)** — Portal verifikasi akuntabilitas barang bukti anti-manipulasi bagi pelapor, pendamping hukum, dan penyidik.
3. **Pemburu Takedown & Kanal Publik (`Takedown.jsx`)** — Arsitektur **2-Step Pipeline Groq**:
   - *Step 1:* Penjelajahan web interaktif real-time (`browser_search` pada `openai/gpt-oss-120b` / `openai/gpt-oss-20b`) ke Help Center resmi platform & portal publik RI.
   - *Step 2:* Ekstraksi skema ketat (`strict: true` JSON Schema pada `openai/gpt-oss-20b`) menjadi *Interactive Step-by-Step Takedown Tracker* dengan checklist progres tersimpan.
4. **HUD Darurat saat Diteror (`Hud.jsx`)** — Analisis taktik pemerasan, rujukan pasal UU TPKS & UU ITE, deteksi eskalasi krisis (`openai/gpt-oss-safeguard-20b`), serta 3 balasan aman pengulur waktu.
5. **Sandbox Audit Forensik (`Sandbox.jsx`)** — Eksekusi Python terverifikasi (`code_interpreter`) untuk menghitung Merkle root dan audit kronologi bukti tanpa mengekspos nama/isi berkas.
6. **Simulasi Kesiapan Uji Sidang (`Trial.jsx`)** — Pengujian celah pembuktian multi-agen sebelum berkas dibawa ke pelaporan resmi.
7. **Keluar Cepat (`QuickExit.jsx`)** — Tombol darurat & pintasan `Esc` 2× untuk membersihkan sesi seketika.

## Menjalankan Proyek
```bash
npm install
npm run dev
```
Middleware lokal di `vite.config.js` otomatis melayani endpoint `/api/ai` saat pengembangan bila `GROQ_API_KEY` (atau `api_groq`) tersedia di `.env`. Tanpa kunci API atau Supabase, aplikasi tetap berjalan penuh dalam **Mode Demo/Tamu**.

## Skema Database Supabase
Jalankan `supabase/schema.sql` pada PostgreSQL Supabase untuk membuat tabel `public.evidence` dan `public.takedown_cases` beserta kebijakan *Row Level Security (RLS)*.
