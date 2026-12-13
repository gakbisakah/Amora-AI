# Amora AI

Platform preservasi bukti digital pra-forensik untuk kasus Kekerasan Berbasis Gender Online (KBGO) dan kejahatan siber. Amora AI membantu warga menyegel bukti secara kriptografis langsung di peramban tanpa mengunggah berkas asli, membagikan paket kasus terenkripsi *end-to-end* (E2EE), memverifikasi keutuhan berkas secara terbuka, serta mencatat progres pelaporan ke kanal resmi.

<p align="left">
  <img src="https://img.shields.io/badge/React-18.3-17324D?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18" />
  <img src="https://img.shields.io/badge/Vite-5.4-17324D?style=flat-square&logo=vite&logoColor=646CFF" alt="Vite 5" />
  <img src="https://img.shields.io/badge/React_Router-6.26-17324D?style=flat-square&logo=reactrouter&logoColor=CA4245" alt="React Router" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL_RLS-0F766E?style=flat-square&logo=supabase&logoColor=3ECF8E" alt="Supabase" />
  <img src="https://img.shields.io/badge/Web_Crypto_API-SHA256_%7C_ECDSA_%7C_AES--GCM-0F766E?style=flat-square&logo=letsencrypt&logoColor=white" alt="Web Crypto API" />
  <img src="https://img.shields.io/badge/OpenTimestamps-Bitcoin_Proof-17324D?style=flat-square&logo=bitcoin&logoColor=F7931A" alt="OpenTimestamps" />
  <img src="https://img.shields.io/badge/Vitest-Unit_%26_Integration-17324D?style=flat-square&logo=vitest&logoColor=6E9F18" alt="Vitest" />
  <img src="https://img.shields.io/badge/Playwright-E2E_%26_A11y-17324D?style=flat-square&logo=playwright&logoColor=2EAD33" alt="Playwright" />
  <img src="https://img.shields.io/badge/Vercel-Serverless_API-17324D?style=flat-square&logo=vercel&logoColor=white" alt="Vercel" />
</p>

> **Batasan & Disclaimer:** Amora AI adalah alat bantu preservasi bukti pra-forensik yang independen. Aplikasi ini **bukan** sistem pelaporan resmi kepolisian, bukan nasihat hukum, dan tidak melakukan penghapusan konten otomatis di platform media sosial. Verifikasi integritas membuktikan berkas tidak berubah sejak disegel, bukan menggantikan pemeriksaan laboratorium forensik digital resmi Polri.

---

## Tujuan & Manfaat

### Tujuan
Menjembatani dua masalah utama dalam pelaporan kekerasan digital:
1. **Bukti mudah rusak sebelum diperiksa** — tangkapan layar terkompresi saat dikirim lewat chat, atau pelaku menghapus akun/pesan sebelum sempat terdokumentasi.
2. **Kekhawatiran privasi korban** — korban enggan mengunggah foto, video, atau percakapan sensitif ke server pihak ketiga.

### Manfaat
- **Bagi Pelapor / Korban:** Mengunci integritas bukti detik itu juga di perangkat sendiri (tanpa unggah berkas asli), memperoleh laporan PDF pra-forensik & Manifes JSON, serta memiliki panduan langkah dan catatan progres pelaporan ke kanal resmi RI.
- **Bagi Pendamping Hukum / LBH:** Menerima kronologi dan metadata bukti terenkripsi E2EE secara rapi tanpa memaksa korban mengulang cerita dari awal, lalu langsung menguji berkas di Verifikator.
- **Bagi Petugas / Penyidik Siber:** Memeriksa 4 lapisan integritas kriptografi secara independen dan meninjau jejak *Chain of Custody* (*append-only*) secara cepat.
- **Bagi Lembaga (Admin):** Mengontrol siapa yang berhak mendapat peran petugas melalui kode undangan sekali pakai yang diverifikasi di server.

---

## Pembeda dari Platform Lain

| Aspek | Platform Pelaporan / Cloud Umum | Amora AI |
| :--- | :--- | :--- |
| **Penyimpanan Berkas Asli** | Foto/video mentah diunggah ke server cloud | **Zero Raw File Upload** — berkas asli 100% tetap di perangkat pengguna; server hanya menyimpan metadata hash & manifes |
| **Kunci Tanda Tangan** | Kunci dikelola server atau tanpa tanda tangan | **ECDSA P-256 (`extractable: false`)** disimpan lokal di IndexedDB perangkat pengguna |
| **Berbagi Kasus** | Data kasus terbaca di database server | **E2EE AES-256-GCM** — server hanya menyimpan *ciphertext*; kunci dekripsi hanya ada di fragmen URL (`#k=...`) |
| **Pembuktian Waktu** | Bergantung pada jam server aplikasi | **OpenTimestamps (`.ots`)** — hanya digest 32-byte SHA-256 yang disegel ke blok Bitcoin (bisa diverifikasi tanpa server Amora) |
| **Verifikasi Bukti** | Tertutup, hanya bisa dicek internal | **Verifikator Publik 4 Lapisan** (`/verifikasi`) dapat dipakai siapa saja tanpa login |
| **Kontrol Peran (RBAC)** | Pilihan peran bebas di sisi frontend | **Server-Authoritative RLS & Trigger** — daftar publik selalu `korban`; peran petugas wajib lewat kode undangan sekali pakai |

---

## Teknologi yang Digunakan

| Kategori | Teknologi | Peran dalam Project |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite 5, React Router 6, Lucide Icons | Antarmuka SPA responsif (desktop & mobile) dengan *code splitting* |
| **Kriptografi Lokal** | W3C Web Crypto API, IndexedDB | SHA-256, ECDSA P-256 non-extractable, AES-256-GCM E2EE, dan *key rotation* |
| **Dokumen & Cap Waktu** | jsPDF, OpenTimestamps Protocol (`.ots`) | Ekspor laporan PDF pra-forensik, Manifes JSON, serta segel & upgrade bukti waktu Bitcoin |
| **Backend & Database** | Supabase (Auth, PostgreSQL, RLS, RPC, Edge Functions) | Autentikasi, penyimpanan metadata, penegakan RBAC, *append-only* `custody_log`, dan `legal_corpus` |
| **AI Pendukung (Opsional)** | Vercel Serverless (`/api/ai`) / Supabase Edge (`ai-proxy`) + Groq | Asisten perapian kronologi dengan redaksi PII ganda (tanpa mengirim berkas asli) |
| **Pengujian & Kualitas** | ESLint, Vitest, Playwright, `@axe-core/playwright` | Lint, unit test, integration test, E2E test, dan audit aksesibilitas WCAG AA |

---

## Fitur Utama

1. **Landing Page Editorial & Demo Uji Hash Offline (`/`)**
   - Uji sidik jari SHA-256 cepat langsung di peramban tanpa akun dan tanpa request jaringan.
   - Panel autentikasi terpadu (Login & Daftar Akun Baru) dengan pembersihan seluruh cache (`localStorage`, `sessionStorage`, Cache Storage, Service Worker, cookie) saat logout.
2. **Brankas Bukti Lokal (`/app/brankas`)**
   - Menghitung SHA-256 dan menandatangani berkas dengan ECDSA P-256 secara lokal.
   - Ekspor **Manifes JSON** (`.manifest.json`), **Laporan PDF Pra-Forensik**, dan bukti waktu **OpenTimestamps (`.ots`)**.
   - Tombol **Cek Konfirmasi** untuk mengecek & meng-upgrade status `.ots` dari `PENDING` menjadi `Terkonfirmasi Blok Bitcoin`.
3. **Kasus Saya & Berbagi E2EE (`/app/kasus-saya`)**
   - Menyusun judul, kronologi, memilih metadata bukti, mengatur masa berlaku tautan, dan memilih peran penerima (**Pendamping**, **Penyidik**, atau **Pilih Semua**).
   - Enkripsi lokal AES-256-GCM yang menghasilkan tautan `?pkg=...#k=...` beserta fitur pencabutan akses seketika (*revoke*).
   - Opsional **AI Case Preparation Assistant** untuk merapikan draf kronologi (PII seperti email & nomor telepon disamarkan otomatis; diberi label eksplisit `AI` atau `SIMULASI`).
4. **Kasus Masuk (`/app/kasus-masuk`)**
   - Khusus **Pendamping Hukum** dan **Penyidik Siber** untuk mendekripsi paket `?pkg=...#k=...` secara lokal di peramban.
   - Menampilkan kronologi, tabel **Chain of Custody** (`EVIDENCE_SEALED` → `PACKAGE_SHARED_E2EE` → `PACKAGE_OPENED`), tombol **Unduh JSON**, serta tombol **Bawa ke Verifikator →** yang otomatis memuat Manifes JSON & `.ots` ke halaman Verifikator.
5. **Verifikator 4 Lapisan (`/verifikasi` & `/app/verifikator`)**
   - Dapat diakses publik tanpa login.
   - Memeriksa: (1) Kecocokan SHA-256 berkas asli, (2) Validitas tanda tangan ECDSA P-256 & fingerprint, (3) Status kunci publik di registri `user_keys`, dan (4) Bukti waktu OpenTimestamps `.ots` (opsional).
6. **Takedown & Pelaporan (`/app/takedown`)**
   - Daftar periksa langkah pelaporan berdasarkan platform & jenis insiden, tautan kanal resmi (Komdigi, SAPA 129, Patroli Siber Polri, LBH, StopNCII.org), dan pencatat progres/nomor tiket pribadi di akun pengguna.
7. **Pencarian Rujukan Hukum (`/app/hukum`) & Bantuan Darurat (`/bantuan`)**
   - Pencarian pasal resmi dari tabel `legal_corpus` (UU TPKS, UU ITE, UU PDP) yang disertai tautan resmi `peraturan.bpk.go.id`.
   - Direktori kontak layanan darurat dan pendampingan.
8. **Keamanan, Privasi, & Manajemen Lembaga (`/app/keamanan`, `/app/privasi`, `/app/admin`)**
   - Rotasi kunci ECDSA, penukaran kode undangan lembaga, riwayat persetujuan data (`consent_log` UU PDP), penghapusan akun & data permanen, serta **Keluar Cepat** (`Esc` 2x) ke halaman netral tanpa menghapus kunci/bukti.

---

## Alur Kerja per Role

### 1. Pelapor / Korban (`korban`)
```text
Daftar / Login ─► Brankas Bukti (Segel lokal SHA-256 + ECDSA + PDF/JSON/.ots)
                      │
                      ▼
               Kasus Saya (Tulis kronologi, pilih penerima 1 atau semua peran, enkripsi E2EE)
                      │
                      ├──► Kirim tautan (?pkg=...#k=...) & serahkan berkas asli terpisah ke Pendamping/Penyidik
                      └──► Takedown & Pelaporan (Ikuti checklist kanal resmi & catat nomor tiket)
```

### 2. Pendamping Hukum / LBH (`pendamping`)
```text
Masuk (via Kode Undangan Admin) ─► Kasus Masuk (Tempel tautan ?pkg=...#k=..., dekripsi lokal)
                                        │
                                        ├──► Tinjau kronologi & tabel Chain of Custody
                                        ├──► Klik "Bawa ke Verifikator" ─► Uji foto asli dari korban (4 Lapisan)
                                        └──► Dampingi tindak lanjut di Takedown & Rujukan Hukum
```

### 3. Petugas / Penyidik Siber (`penyidik`)
```text
Masuk (via Kode Undangan Admin) ─► Kasus Masuk (Dekripsi paket E2EE lokal)
                                        │
                                        ├──► Periksa jejak Chain of Custody (append-only)
                                        ├──► Klik "Bawa ke Verifikator" ─► Uji integritas 4 Lapisan berkas asli
                                        └──► Rujuk pasal terkait di Rujukan Hukum
```

### 4. Administrator Lembaga (`admin`)
```text
Masuk sebagai Admin ─► Kelola Undangan Lembaga (/app/admin)
                            │
                            ├──► Terbitkan kode undangan sekali pakai (Pendamping / Penyidik)
                            └──► Cabut kode undangan jika diperlukan
```
> **Catatan Keamanan:** Admin tidak memiliki akses ke Brankas Bukti maupun Kasus Masuk milik korban. Akun `admin` hanya ditetapkan langsung oleh pengelola sistem di database.

### 5. Pengunjung Publik (Tanpa Login)
- **`/`** — Memahami alur aplikasi dan mencoba demo hitung hash SHA-256 lokal.
- **`/verifikasi`** — Memverifikasi berkas asli + Manifes JSON (+ `.ots` opsional) secara independen.
- **`/bantuan`** — Mengakses nomor & tautan layanan bantuan darurat.

---

## Struktur Folder Lengkap

```text
amora-ai/
├── api/                                # Serverless endpoint (Vercel)
│   ├── _policy.js                      # Kebijakan redaksi PII & validasi request AI
│   └── ai.js                           # Proxy AI Case Preparation Assistant (Groq)
├── data/                               # Data korpus rujukan hukum
│   ├── legal_corpus.official.json      # Korpus pasal resmi (UU TPKS, UU ITE, UU PDP)
│   └── legal_corpus.sample.json        # Template contoh korpus hukum
├── docs/                               # Dokumentasi teknis & audit
│   ├── PRODUCT_SCOPE.md
│   ├── QA_REPORT.md
│   ├── ROADMAP.md
│   ├── SECURITY_MODEL.md
│   └── USER_WORKFLOW.md
├── public/                             # Aset statis publik & PWA
│   ├── Bg.png                          # Ilustrasi background panel autentikasi
│   ├── favicon.svg
│   ├── manifest.webmanifest
│   └── sw.js                           # Service Worker
├── scripts/
│   └── import_legal_corpus.mjs         # Skrip impor korpus hukum resmi ke Supabase
├── src/
│   ├── components/
│   │   ├── AppLayout.jsx               # Shell navigasi sidebar, topbar, & mobile drawer
│   │   ├── AuthTransitionOverlay.jsx   # Animasi loading transisi login & logout
│   │   ├── Dropzone.jsx                # Area pilih / seret berkas lokal
│   │   ├── Logo.jsx                    # Komponen logo Amora AI
│   │   ├── PublicLayout.jsx            # Layout halaman publik (/verifikasi, /bantuan)
│   │   └── QuickExit.jsx               # Tombol keluar cepat & pintasan Esc 2x
│   ├── lib/
│   │   ├── ai.js                       # Client AI Case Prep + fallback simulasi
│   │   ├── auth.jsx                    # AuthProvider, RBAC, & pembersih cache logout
│   │   ├── cases.js                    # Enkripsi/dekripsi paket E2EE & multi-role share
│   │   ├── crypto.js                   # SHA-256, ECDSA P-256, AES-256-GCM, Manifes
│   │   ├── custody.js                  # Chain of Custody append-only & verifikasi rantai
│   │   ├── i18n.jsx                    # Provider teks statis & preferensi
│   │   ├── keystore.js                 # Penyimpanan kunci non-extractable (IndexedDB)
│   │   ├── legal.js                    # Pencarian rujukan hukum (legal_corpus)
│   │   ├── ots.js                      # Penyegelan, verifikasi, & upgrade OpenTimestamps
│   │   ├── pdf.js                      # Generator Laporan PDF Pra-Forensik (jsPDF)
│   │   ├── security.js                 # Validasi sandi, redaksi PII, & panic wipe
│   │   ├── store.js                    # Adapter metadata bukti & takedown (Supabase/lokal)
│   │   └── supabase.js                 # Inisialisasi Supabase client
│   ├── pages/
│   │   ├── Admin.jsx                   # Manajemen kode undangan lembaga
│   │   ├── Auth.jsx                    # Form Login & Daftar Akun Baru
│   │   ├── Dashboard.jsx               # Ringkasan ruang kerja sesuai peran
│   │   ├── IncomingCases.jsx           # Penerimaan & dekripsi paket E2EE (Pendamping/Penyidik)
│   │   ├── Landing.jsx                 # Landing page editorial 5 slide
│   │   ├── LegalAssistant.jsx          # Pencarian rujukan hukum resmi
│   │   ├── MyCases.jsx                 # Pembuatan paket E2EE, AI Prep, & manajemen tautan
│   │   ├── Privacy.jsx                 # Pengelolaan persetujuan UU PDP & hapus akun
│   │   ├── SecuritySettings.jsx        # Status/rotasi kunci ECDSA & tukar kode undangan
│   │   ├── Support.jsx                 # Direktori bantuan darurat & layanan resmi
│   │   ├── Takedown.jsx                # Checklist & pelacak status takedown mandiri
│   │   ├── Vault.jsx                   # Brankas penyegelan bukti lokal
│   │   └── Verifier.jsx                # Verifikator integritas 4 lapisan
│   ├── App.jsx                         # Routing utama & RoleGuard RBAC
│   ├── landing-legacy.css              # Styling Landing Page & Auth split-screen
│   ├── main.jsx                        # Entry point React & registrasi SW
│   └── styles.css                      # Sistem desain aplikasi (Navy #17324D + Teal #0F766E)
├── supabase/
│   ├── config.toml
│   ├── schema.sql                      # Skema dasar awal
│   ├── functions/ai-proxy/index.ts     # Supabase Edge Function proxy AI
│   └── migrations/
│       └── 202612070001_amora_security_full.sql  # Migrasi penuh 11 tabel, RLS, trigger, & RPC
├── tests/
│   ├── unit/                           # Unit test kriptografi, keamanan, custody, legal, takedown
│   ├── integration/                    # Integration test alur RBAC & E2EE
│   └── e2e/                            # Playwright E2E & audit aksesibilitas WCAG AA
├── config.json                         # Konfigurasi peran, rute, tabel, dan kanal resmi
├── eslint.config.js
├── index.html
├── package.json
├── playwright.config.js
├── vercel.json
├── vite.config.js
└── vitest.config.js
```

---

## Cara Clone & Menjalankan Project

### 1. Prasyarat
- **Node.js 20+** dan **npm**
- Akun/project **Supabase** (untuk autentikasi cloud, sinkronisasi metadata, dan RBAC server)

### 2. Clone Repository & Instal Dependensi
```bash
git clone https://github.com/gakbisakah/Amora-AI.git
cd Amora-AI
npm install
```

### 3. Konfigurasi Environment (`.env`)
Salin `.env.example` menjadi `.env`:
```bash
cp .env.example .env
```
Isi variabel yang diperlukan di `.env`:
```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<supabase-anon-key>

# Opsional — hanya untuk server/Vercel/Supabase Secrets (jangan beri awalan VITE_)
GROQ_API_KEY=<groq-api-key>
```

### 4. Siapkan Database Supabase & Korpus Hukum
1. Jalankan SQL migrasi penuh [202612070001_amora_security_full.sql](supabase/migrations/202612070001_amora_security_full.sql) pada SQL Editor Supabase project Anda (membentuk 11 tabel, kebijakan RLS, trigger, dan fungsi RPC).
2. Impor data pasal hukum resmi ke tabel `legal_corpus`:
   ```bash
   SUPABASE_URL=https://<project-ref>.supabase.co \
   SUPABASE_SERVICE_ROLE_KEY=<service-role-key> \
   node scripts/import_legal_corpus.mjs data/legal_corpus.official.json
   ```

### 5. Jalankan Aplikasi Secara Lokal
```bash
npm run dev
```
Buka `http://localhost:5173` di peramban Anda.

### 6. Build & Pengujian Otomatis
```bash
npm run lint              # Pemeriksaan ESLint
npm run test:unit         # Unit test (Vitest)
npm run test:integration  # Integration test (Vitest)
npm run build             # Build produksi ke folder dist/
npm run preview           # Pratinjau hasil build produksi
npm run test:e2e          # Pengujian E2E (Playwright)
npm run test:a11y         # Audit responsif & aksesibilitas WCAG AA (axe-core)
npm run verify:all        # Menjalankan seluruh rangkaian verifikasi sekaligus
```

---

## Dokumentasi Tambahan

- [Ruang Lingkup Produk (`docs/PRODUCT_SCOPE.md`)](docs/PRODUCT_SCOPE.md)
- [Alur Pengguna & Rute (`docs/USER_WORKFLOW.md`)](docs/USER_WORKFLOW.md)
- [Model Keamanan & Privasi (`docs/SECURITY_MODEL.md`)](docs/SECURITY_MODEL.md)
- [Laporan QA & Pengujian (`docs/QA_REPORT.md`)](docs/QA_REPORT.md)
- [Peta Jalan Pengembangan (`docs/ROADMAP.md`)](docs/ROADMAP.md)
