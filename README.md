# Amora AI — Platform Preservasi Bukti Digital Pra-Forensik (KBGO)

Amora AI adalah platform preservasi bukti digital pra-forensik berbasis **React + Vite** dan **Supabase** yang membantu korban Kekerasan Berbasis Gender Online (KBGO) mengamankan bukti secara lokal di perangkat, membagikan paket metadata kasus secara terenkripsi *end-to-end* (E2EE), memverifikasi integritas bukti secara independen, dan mengelola tindak lanjut pelaporan secara terstruktur.

> **Disclaimer Penting:** Amora AI adalah platform dukungan independen untuk preservasi bukti digital pra-forensik. Amora AI **bukan** sistem pelaporan resmi kepolisian, bukan pengganti aparat penegak hukum, bukan nasihat hukum, dan tidak terhubung langsung dengan basis data pemerintah atau platform media sosial.

---

## Kapabilitas Inti (MVP Final)

1. **Brankas Bukti Lokal (`/app/brankas`)**
   - Pemrosesan berkas bukti asli **100% lokal di peramban** menggunakan Web Crypto API (`SHA-256` & `ECDSA P-256`).
   - Berkas bukti asli **tidak pernah diunggah** ke penyimpanan server Amora saat proses penyegelan.
   - Kunci privat `ECDSA P-256` dibuat dengan `extractable: false` dan disimpan di IndexedDB (`amora_keystore_v1`), disertai dukungan rotasi kunci.
   - Ekspor **Manifes JSON** (`.manifest.json`) dan **Laporan PDF Pra-Forensik** (`jsPDF`).
   - Penyegelan cap waktu opsional **OpenTimestamps (`.ots`)** yang hanya mengirimkan digest 32-byte SHA-256 (membedakan status `PENDING` vs `CONFIRMED`).

2. **Berbagi Kasus E2EE & Kasus Masuk (`/app/kasus-saya` → `/app/kasus-masuk`)**
   - Enkripsi paket metadata kasus di sisi peramban menggunakan **AES-256-GCM** (IV 96-bit).
   - Kunci dekripsi hanya berada pada fragmen URL (`#k=...`) dan tidak dikirim dalam permintaan HTTP.
   - Pengaturan masa berlaku (*expiration*) dan **pencabutan akses seketika** (`revoked_at`).
   - Penjelasan eksplisit bahwa paket E2EE hanya memuat metadata, hash, tanda tangan, manifes, kronologi, dan rantai custody — berkas bukti asli diserahkan terpisah melalui saluran aman yang disepakati.

3. **Verifikator 4 Lapisan Terbuka (`/verifikasi` & `/app/verifikator`)**
   - Dapat diakses publik tanpa perlu login.
   - Memeriksa 4 lapisan secara deterministik: (1) Keutuhan SHA-256 berkas asli, (2) Tanda tangan ECDSA P-256 & keterikatan payload/fingerprint, (3) Status registri kunci publik (`user_keys`), dan (4) Atestasi OpenTimestamps (`.ots`, opsional).
   - Menampilkan status `PASS`, `FAIL`, `PENDING`, atau `UNAVAILABLE` pada setiap lapisan dan menolak menyimpulkan valid bila lapisan wajib gagal.

4. **Chain of Custody (`custody_log`)**
   - Pencatatan berantai hash SHA-256 (*append-only*) untuk 5 peristiwa inti: `EVIDENCE_SEALED`, `OTS_ANCHORED`, `PACKAGE_SHARED_E2EE`, `PACKAGE_OPENED`, `PACKAGE_REVOKED`.
   - Di server Supabase, mutasi `UPDATE`/`DELETE` ditolak oleh trigger PostgreSQL (`trg_block_custody_mutation`) dan penyisipan hanya melalui RPC `append_custody_log`.

5. **Pelacakan Takedown & Pelaporan (`/app/takedown`)**
   - Alur terpandu 4 langkah: detail insiden, platform tujuan, daftar periksa & tautan resmi, serta linimasa status (`DISUSUN → DILAPOR → DITANGGAPI → SELESAI / DIEKSKALASI`).
   - Memisahkan secara tegas sumber status **Dicatat Pengguna** vs **Dikonfirmasi Lembaga**, serta menjadikan pengingat waktu (default 48 jam) murni sebagai pengingat pribadi.

6. **Pencarian Rujukan Hukum Resmi (`/app/hukum`) & Direktori Bantuan (`/bantuan`)**
   - Pencarian pasal hukum hanya dari korpus terverifikasi (`legal_corpus` dengan URL `https://`). Jika kosong atau tidak cocok, menampilkan *"Tidak ditemukan rujukan resmi yang sesuai."*
   - Direktori bantuan darurat dan layanan resmi (Polri 110, SAPA 129, LPSK, Komnas Perempuan, Komdigi, LBH APIK, SAFEnet, StopNCII).

7. **AI Case Preparation Assistant (Opsional di `/app/kasus-saya`)**
   - Satu fitur AI pendukung untuk merapikan kronologi, menyusun draf laporan yang dapat diedit, dan daftar periksa persiapan.
   - Redaksi PII ganda (klien & server), tanpa mengirim berkas bukti asli, tanpa menyimpan log isi pesan, serta pelabelan eksplisit `AI` atau `SIMULASI`.

8. **Keamanan, RBAC Server-Authoritative, & Privasi (`/app/keamanan`, `/app/privasi`, `/app/admin`)**
   - 4 peran berbasis server (`korban`, `pendamping`, `penyidik`, `admin`) + Mode Tamu lokal (`MODE TAMU`).
   - Keluar Cepat (*Quick Exit*) non-destruktif ke halaman netral tanpa menghapus kunci/bukti.
   - Pengelolaan persetujuan (`consent_log`) dan penghapusan data/akun permanen dengan dialog konfirmasi.

---

## Menjalankan Proyek Secara Lokal

### Prasyarat
- Node.js 20+ dan npm

### Instalasi & Pengembangan
1. Salin `.env.example` menjadi `.env` dan isi variabel yang diperlukan:
   - `VITE_SUPABASE_URL` (opsional, untuk autentikasi & sinkronisasi metadata cloud)
   - `VITE_SUPABASE_ANON_KEY` (opsional)
   - `GROQ_API_KEY` (opsional, **hanya di server/Secrets**, jangan pernah diawali `VITE_`)
2. Pasang dependensi:
   ```bash
   npm install
   ```
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```

### Pengujian & Verifikasi Otomatis
```bash
npm run lint              # ESLint
npm run test:unit         # Unit test kriptografi, custody, legal, takedown, keamanan
npm run test:integration  # Integration test RBAC config, E2EE, log safety, secret hygiene
npm run build             # Production build Vite
npm run test:e2e          # Playwright E2E (Zero-Upload, Verifier, RBAC, AI, Privacy)
npm run test:a11y         # Playwright Responsive (360px–1440px) & axe-core WCAG AA
npm run verify:all        # Menjalankan seluruh rangkaian verifikasi berurutan
```

---

## Deploy & Supabase
- **Frontend & Serverless API (`/api/ai`)**: Siap deploy ke Vercel (`vercel.json` sudah memuat SPA rewrite).
- **Supabase Database**: Terapkan migrasi di `supabase/migrations/202612070001_amora_security_full.sql`.
- **Supabase Edge Function**: Deploy `supabase/functions/ai-proxy` dengan `npm run deploy:edge` dan atur `GROQ_API_KEY` di Supabase Secrets.
- **Impor Korpus Hukum Resmi**: `node scripts/import_legal_corpus.mjs <file_korpus_resmi.json>`.

---

## Dokumentasi Teknis Lengkap

- [Ruang Lingkup Produk (PRODUCT_SCOPE.md)](docs/PRODUCT_SCOPE.md)
- [Alur Pengguna & Rute (USER_WORKFLOW.md)](docs/USER_WORKFLOW.md)
- [Model Keamanan & Privasi (SECURITY_MODEL.md)](docs/SECURITY_MODEL.md)
- [Laporan QA & Pengujian Otomatis (QA_REPORT.md)](docs/QA_REPORT.md)
- [Peta Jalan Fitur Ditunda (ROADMAP.md)](docs/ROADMAP.md)
