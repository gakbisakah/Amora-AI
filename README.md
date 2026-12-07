# Amora AI — Preservasi Bukti Digital Pra-Forensik (KBGO)

Amora AI adalah aplikasi web **zero-upload** berbasis React + Vite dan Supabase untuk korban Kekerasan Berbasis Gender Online (KBGO). Seluruh proses penghitungan hash SHA-256, tanda tangan digital ECDSA P-256 non-extractable, enkripsi paket kasus E2EE (AES-256-GCM), serta verifikasi integritas berjalan **100% lokal di peramban** tanpa pernah mengunggah berkas bukti asli korban.

## Fitur Utama
- **Brankas Bukti Lokal**: SHA-256, kunci ECDSA P-256 persisten non-extractable di IndexedDB (`user_keys` + rotasi kunci), Manifes JSON dengan `signer.fingerprint`, Laporan PDF, penyegelan OpenTimestamps (`.ots`), dan permintaan RFC 3161 (`.tsq`).
- **Verifikator 4 Lapisan & Portal Publik (`/verifikasi`)**: Verifikasi tanpa login untuk keutuhan berkas, tanda tangan ECDSA, status kunci terdaftar (`user_keys`), dan bukti waktu (`.ots` pending / terkonfirmasi blok Bitcoin `#N`, atau RFC 3161 `.tsr`).
- **Kasus Saya & Berbagi E2EE → Kasus Masuk**: Enkripsi AES-256-GCM dengan kunci hanya di fragmen URL (`#k=...`), kedaluwarsa, batas buka, cabut akses, permintaan akses lanjutan (hanya korban yang dapat menyetujui), serta **Chain of Custody** append-only berantai hash (`custody_log`).
- **Keamanan Korban**: Panic Wipe penuh (`Keluar cepat` / `Esc` 2x dalam 0,7 detik, < 1 detik), Mode Penyamaran (Kalkulator / Catatan berfungsi nyata) + PIN + auto-lock, cadangan terenkripsi PBKDF2 + AES-GCM, serta PWA offline-first.
- **SDG 16 & Kepatuhan UU PDP**: Asisten Hukum Bersumber (`legal_corpus` + skrip impor resmi), Pelacak Status Kasus & SLA, Dashboard Transparansi publik (`/transparansi`) dengan **k-anonymity ≥ 5 kasus**, halaman Privasi (`consent_log` & hapus akun), dan halaman Bantuan Darurat (`/bantuan`).

## Menjalankan Lokal
1. Salin `.env.example` menjadi `.env` dan isi variabel yang diperlukan (jangan pernah menaruh `GROQ_API_KEY` dengan awalan `VITE_`).
2. Pasang dependensi: `npm install`
3. Jalankan dev server: `npm run dev`
4. Uji kualitas:
   - `npm run lint`
   - `npm test`
   - `npm run build`

## Migrasi Supabase & Edge Function
- Terapkan migrasi SQL di `supabase/migrations/202612070001_amora_security_full.sql`.
- Deploy Edge Function terverifikasi JWT: `npm run deploy:edge` (set `GROQ_API_KEY` di Supabase Secrets).
- Impor korpus hukum resmi dari JDIH: `node scripts/import_legal_corpus.mjs <file_korpus_resmi.json>`.

## Dokumentasi Keamanan & Arsitektur
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/CRYPTO.md](docs/CRYPTO.md)
- [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md)
- [docs/DPIA.md](docs/DPIA.md)
