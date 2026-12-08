# Laporan Final Lengkap: Fitur, Peran (Role), Arsitektur, dan Alur Sistem — Amora AI

> **Proyek:** Amora AI (`amora-ai` v2.0.0) — Platform Preservasi Bukti Digital Pra-Forensik untuk Korban Kekerasan Berbasis Gender Online (KBGO)  
> **Prinsip Inti:** *Zero-Upload* (100% pemrosesan kriptografi lokal di peramban), *End-to-End Encryption (E2EE)*, *Append-Only Chain of Custody*, Kepatuhan **UU No. 27 Tahun 2022 (UU PDP)**, dan dukungan **SDG 16 (Akses Keadilan & Kelembagaan Akuntabel)**.

---

## Daftar Isi

1. [Ringkasan Eksekutif & Arsitektur Sistem](#1-ringkasan-eksekutif--arsitektur-sistem)
2. [Daftar Lengkap Peran (Roles) & Matriks Hak Akses (RBAC)](#2-daftar-lengkap-peran-roles--matriks-hak-akses-rbac)
3. [Daftar Lengkap Fitur & Modul Aplikasi](#3-daftar-lengkap-fitur--modul-aplikasi)
4. [Alur Lengkap Sistem (End-to-End Workflows)](#4-alur-lengkap-sistem-end-to-end-workflows)
   - [Alur 1: Autentikasi, Pendaftaran Publik, Mode Tamu, & Eskalasi Peran via Undangan Lembaga](#alur-1-autentikasi-pendaftaran-publik-mode-tamu--eskalasi-peran-via-undangan-lembaga)
   - [Alur 2: Preservasi Bukti Digital di Brankas Bukti (T0 → T1 → T2)](#alur-2-preservasi-bukti-digital-di-brankas-bukti-t0--t1--t2)
   - [Alur 3: Berbagi Paket Kasus E2EE (Korban → Pendamping / Penyidik), Pencabutan, & Akses Lanjutan](#alur-3-berbagi-paket-kasus-e2ee-korban--pendamping--penyidik-pencabutan--akses-lanjutan)
   - [Alur 4: Verifikasi Integritas 4 Lapisan (Publik & Internal)](#alur-4-verifikasi-integritas-4-lapisan-publik--internal)
   - [Alur 5: Chain of Custody (Append-Only Hash Chain)](#alur-5-chain-of-custody-append-only-hash-chain)
   - [Alur 6: Respon Darurat (HUD) & Deteksi Eskalasi Krisis](#alur-6-respon-darurat-hud--deteksi-eskalasi-krisis)
   - [Alur 7: Jalur Takedown, Pelacak Status Kasus & SLA, serta Opt-in Transparansi](#alur-7-jalur-takedown-pelacak-status-kasus--sla-serta-opt-in-transparansi)
   - [Alur 8: Audit Forensik (Merkle Root) & Simulasi Sidang](#alur-8-audit-forensik-merkle-root--simulasi-sidang)
   - [Alur 9: Asisten Hukum Bersumber Resmi (Anti-Halusinasi)](#alur-9-asisten-hukum-bersumber-resmi-anti-halusinasi)
   - [Alur 10: Dashboard Transparansi Publik (k-Anonymity ≥ 5)](#alur-10-dashboard-transparansi-publik-k-anonymity--5)
   - [Alur 11: Keamanan Fisik Perangkat — Panic Wipe, Mode Penyamaran, Cadangan Terenkripsi, & Rotasi Kunci](#alur-11-keamanan-fisik-perangkat--panic-wipe-mode-penyamaran-cadangan-terenkripsi--rotasi-kunci)
   - [Alur 12: Kepatuhan UU PDP (Consent Log & Hak Penghapusan Permanen)](#alur-12-kepatuhan-uu-pdp-consent-log--hak-penghapusan-permanen)
   - [Alur 13: Pipeline Layanan AI Server-Side & Fallback](#alur-13-pipeline-layanan-ai-server-side--fallback)
   - [Alur 14: Sinkronisasi Realtime & Mode Offline-First (PWA)](#alur-14-sinkronisasi-realtime--mode-offline-first-pwa)
5. [Arsitektur Basis Data, RLS, Trigger, & Fungsi Server (Supabase)](#5-arsitektur-basis-data-rls-trigger--fungsi-server-supabase)
6. [Spesifikasi Kriptografi & Model Ancaman](#6-spesifikasi-kriptografi--model-ancaman)

---

## 1. Ringkasan Eksekutif & Arsitektur Sistem

**Amora AI** dirancang untuk menjembatani kesiapan bukti digital milik warga/korban KBGO dengan kebutuhan verifikasi cepat dan anti-manipulasi bagi **Pendamping Hukum (LBH / UPTD PPA)** serta **Petugas / Penyidik Siber Polri**.

### Prinsip Arsitektur Utama
| Pilar | Implementasi Teknis |
|---|---|
| **Zero-Upload (100% Lokal)** | Berkas asli (foto, video, tangkapan layar, audio) **tidak pernah meninggalkan perangkat korban**. Seluruh penghitungan SHA-256, penandatanganan ECDSA P-256, pembuatan PDF, dan enkripsi AES-256-GCM berjalan di peramban via W3C Web Crypto API (`crypto.subtle`). |
| **Kunci Privat Non-Extractable** | Pasangan kunci ECDSA P-256 dibuat dengan `extractable: false` dan disimpan langsung sebagai objek `CryptoKey` di IndexedDB (`amora_keystore_v1`), sehingga tidak dapat diekspor oleh skrip apa pun. |
| **Zero-Knowledge E2EE Sharing** | Paket kasus yang dibagikan ke Pendamping/Penyidik dienkripsi dengan AES-256-GCM (IV 96-bit). Server (`case_packages`) hanya menyimpan `ciphertext_b64` dan `iv_b64`, sementara kunci dekripsi hanya diletakkan di fragmen URL (`#k=...`) yang tidak pernah dikirim dalam permintaan HTTP. |
| **Server-Side Security Enforcement** | Hak akses peran, batas pembukaan paket, pencabutan akses, penolakan mutasi `custody_log`, dan penghapusan akun ditegakkan di server PostgreSQL melalui **Row Level Security (RLS)**, **Trigger**, dan fungsi **`SECURITY DEFINER`** — bukan hanya di UI frontend. |
| **AI Aman & Opsional** | Seluruh alur inti aplikasi tetap berjalan 100% tanpa AI. Jika AI digunakan, data melalui redaksi PII ganda (klien & server), autentikasi JWT, *rate limit* 20 req/5 menit, validasi JSON ketat, tanpa pencatatan log pesan, serta pelabelan eksplisit `AI` atau `SIMULASI`. |

### Diagram Arsitektur Tingkat Tinggi

```mermaid
flowchart LR
  subgraph Client["Peramban Korban / Petugas (React + Vite + PWA)"]
    UI["Antarmuka Adaptif 4 Peran"]
    Crypto["Web Crypto API\n(SHA-256, ECDSA P-256, AES-256-GCM, PBKDF2)"]
    IDB["IndexedDB\n(amora_keystore_v1 · Non-Extractable)"]
    LS["localStorage / sessionStorage\n(Guest/Offline & Active Case)"]
    SW["Service Worker (PWA Offline-First)"]
  end

  subgraph Supabase["Supabase Cloud (PostgreSQL + Auth + Edge)"]
    Auth["Supabase Auth (JWT)"]
    DB["PostgreSQL + RLS + Triggers\n(11 Tabel + RPC SECURITY DEFINER)"]
    RT["Supabase Realtime\n(postgres_changes)"]
    Edge["Edge Function: ai-proxy\n(JWT, Rate Limit, PII Redaction)"]
  end

  subgraph External["Layanan Eksternal (Hanya Hash / Teks Terredaksi)"]
    OTS["OpenTimestamps Calendars\n(Hanya 32-byte SHA-256)"]
    Groq["Groq LLM API\n(Teks PII Terredaksi)"]
    PublicGov["Kanal Resmi RI\n(SAPA 129, Komdigi, Patroli Siber, StopNCII)"]
  end

  UI --> Crypto
  Crypto --> IDB
  UI --> LS
  UI --> SW
  UI <--> Auth
  UI <--> DB
  UI <--> RT
  UI --> Edge
  Edge --> Groq
  Crypto -- "Hanya 32-byte digest" --> OTS
  UI -. "Tautan Eskalasi Resmi" .-> PublicGov
```

---

## 2. Daftar Lengkap Peran (Roles) & Matriks Hak Akses (RBAC)

Sistem Amora AI memiliki **4 peran resmi berbasis server** (`korban`, `pendamping`, `penyidik`, `admin`), ditambah **Mode Tamu Lokal** (`guest`) serta **Portal Publik Tanpa Login**.

### 2.1 Ringkasan Setiap Peran

| Kode Peran | Label Resmi | Cara Mendapatkan Peran | Fokus Utama & Kewenangan |
|---|---|---|---|
| **`korban`** *(default)* | **Pelapor / Korban** | Otomatis saat pendaftaran publik (`/daftar`). Trigger server `handle_new_user` selalu memaksa peran awal = `korban`. | Mengamankan bukti lokal di Brankas, menyegel waktu (`.ots`/`.tsq`), memantau respon darurat (HUD), menyusun & melacak takedown/SLA, mengenkripsi & membagikan paket kasus E2EE, mencabut akses, serta menyetujui/menolak permintaan perpanjangan akses. |
| **`pendamping`** | **Pendamping Hukum / LBH** | **Hanya** dengan menukar kode undangan sekali pakai (`AMR-PEN-...`) terbitan Admin melalui RPC `redeem_invite`. | Membuka & mendekripsi paket kasus E2EE dari korban (`Kasus Masuk`), memverifikasi 4 lapis integritas berkas, mendampingi pelaporan takedown, menjalankan Simulasi Sidang, dan mencari rujukan pasal resmi. |
| **`penyidik`** | **Petugas / Penyidik Siber** | **Hanya** dengan menukar kode undangan sekali pakai (`AMR-PEN-...` / `AMR-PENY-...`) terbitan Admin melalui RPC `redeem_invite`. | Membuka & mendekripsi paket kasus E2EE dari korban (`Kasus Masuk`), memverifikasi 4 lapis integritas berkas, menjalankan **Audit Forensik** (Merkle Root & kronologi), menjalankan Simulasi Sidang, dan mencari rujukan pasal resmi. |
| **`admin`** | **Administrator Lembaga** | Ditetapkan langsung oleh pengelola sistem di basis data (perubahan `role` langsung dari klien diblokir trigger `trg_guard_profile_role_change`). | Menerbitkan & mencabut kode undangan lembaga sekali pakai (`institution_invites`) untuk Pendamping/Penyidik, mengelola `legal_corpus` resmi, serta memverifikasi berkas. |
| **`guest`** *(lokal)* | **Mode Tamu (Lokal)** | Tombol eksplisit *"Masuk Mode Tamu"* di halaman login (bukan *fallback* sandi salah). Berjalan dengan cakupan rute `korban`. | Menggunakan fitur inti secara 100% lokal (`localStorage` + IndexedDB) tanpa akun cloud. Selalu menampilkan spanduk permanen `MODE TAMU`. Tidak dapat menukar kode undangan atau sinkronisasi cloud. |
| **Publik (Tanpa Login)** | **Pengunjung / Petugas Eksternal** | Akses langsung tanpa autentikasi. | Mengakses Landing Page + Uji Hash Lokal (`/`), Verifikator 4 Lapisan (`/verifikasi`), Dashboard Transparansi Publik (`/transparansi`), dan Bantuan Darurat (`/bantuan`). |

### 2.2 Matriks Hak Akses Rute (Route-Level RBAC)

Penegakan rute di antarmuka dikontrol oleh `Private` dan `RoleGuard` di `src/App.jsx` mengacu pada `config.json` (`roles.*.allowedRoutes`), dan data di server dikunci ulang oleh RLS PostgreSQL.

| Rute | Halaman / Modul | Publik | `korban` / `guest` | `pendamping` | `penyidik` | `admin` |
|---|---|:---:|:---:|:---:|:---:|:---:|
| `/` | Landing Page + Uji SHA-256 Lokal | Ya | Ya | Ya | Ya | Ya |
| `/masuk`, `/daftar` | Autentikasi (Masuk & Daftar) | Ya | Ya | Ya | Ya | Ya |
| `/verifikasi` | Verifikator 4 Lapisan (Publik) | Ya | Ya | Ya | Ya | Ya |
| `/transparansi` | Dashboard Transparansi (k ≥ 5) | Ya | Ya | Ya | Ya | Ya |
| `/bantuan` | Bantuan & Dukungan Darurat (Publik) | Ya | Ya | Ya | Ya | Ya |
| `/app` | Beranda / Dashboard Adaptif | - | Ya | Ya | Ya | Ya |
| `/app/brankas` | Brankas Bukti Lokal | - | **Ya** | - | - | - |
| `/app/kasus-saya` | Kasus Saya & Berbagi E2EE | - | **Ya** | - | - | - |
| `/app/kasus-masuk` | Kasus Masuk (Dekripsi E2EE) | - | - | **Ya** | **Ya** | - |
| `/app/verifikator` | Verifikator 4 Lapisan (Internal) | - | Ya | Ya | Ya | Ya |
| `/app/takedown` | Jalur Takedown & Pelacak SLA | - | **Ya** | **Ya** | - | - |
| `/app/hud` | Respon Darurat (HUD) | - | **Ya** | - | - | - |
| `/app/hukum` | Asisten Hukum Bersumber | - | Ya | Ya | Ya | Ya |
| `/app/sandbox` | Audit Forensik (Merkle Root) | - | - | - | **Ya** | - |
| `/app/uji-sidang` | Simulasi Sidang | - | - | **Ya** | **Ya** | - |
| `/app/admin` | Admin Undangan Lembaga | - | - | - | - | **Ya** |
| `/app/keamanan` | Pengaturan Keamanan & Inklusi | - | Ya | Ya | Ya | Ya |
| `/app/privasi` | Privasi & Hak Subjek Data (UU PDP) | - | Ya | Ya | Ya | Ya |
| `/app/bantuan` | Bantuan & Dukungan Darurat (Internal) | - | Ya | Ya | Ya | Ya |

> **Catatan Penting Keamanan Peran:**
> 1. Pendaftaran publik **tidak pernah** menampilkan pilihan peran — siapa pun yang mendaftar otomatis menjadi `korban`.
> 2. Kolom `profiles.role` dilindungi oleh trigger PostgreSQL `trg_guard_profile_role_change`: percobaan `UPDATE profiles SET role = 'penyidik'` langsung dari klien akan **ditolak oleh database**.
> 3. Hanya fungsi server `SECURITY DEFINER` (`redeem_invite`) yang dapat mengaktifkan variabel sesi internal `amora.bypass_role_guard = 'on'` untuk mengubah peran secara atomik setelah memvalidasi kode undangan.

---

## 3. Daftar Lengkap Fitur & Modul Aplikasi

### A. Portal Publik (Tanpa Login)
1. **Landing Page Presentasi 5-Slide & Uji Hash Lokal (`/`)** — `src/pages/Landing.jsx`
   - Navigasi slide interaktif (wheel, sentuh, tombol panah, indikator titik).
   - **Widget Uji SHA-256 Offline**: Pengunjung dapat menyeret satu berkas untuk langsung melihat sidik jari SHA-256 yang dihitung 100% lokal tanpa akun dan tanpa unggahan.
   - Slide 0: Hero & Uji Hash; Slide 1: Tantangan & Solusi Layanan Publik; Slide 2: Rantai Integritas T0–T2; Slide 3: Modul & 3 Peran; Slide 4: Panel Masuk/Daftar tertanam (*embedded*).
2. **Verifikator Integritas Publik (`/verifikasi`)** — `src/pages/Verifier.jsx`
   - Dapat dipakai oleh petugas SPKT, Unit Siber Polri, UPTD PPA, jaksa, hakim, atau siapa pun tanpa perlu login.
   - Memverifikasi 4 lapisan: (1) Keutuhan SHA-256 berkas asli vs manifes, (2) Validitas tanda tangan ECDSA P-256 & keterikatan payload, (3) Status pendaftaran kunci publik di `user_keys` (`active` / `rotated` / `unregistered`), (4) Bukti waktu OpenTimestamps (`.ots` *pending* / *confirmed* blok Bitcoin `#N`) atau RFC 3161 (`.tsr`).
3. **Dashboard Transparansi Publik (`/transparansi`)** — `src/pages/Transparency.jsx`
   - Menampilkan statistik agregat anonim dari laporan *opt-in* (jumlah kasus per platform & rata-rata jam respons).
   - Menegakkan **k-anonymity ≥ 5 kasus** di level database (`get_transparency_aggregates`) dan klien: kelompok `< 5` kasus otomatis disembunyikan agar korban tidak bisa di-reidentifikasi.
   - Mendukung ekspor CSV agregat anonim.
4. **Bantuan & Dukungan Darurat (`/bantuan` & `/app/bantuan`)** — `src/pages/Support.jsx`
   - Panduan langkah aman berbahasa sederhana (ramah trauma).
   - Direktori kontak resmi gratis: **SAPA 129 (KemenPPPA / UPTD PPA)**, **Polri 110 & Patroli Siber**, **Aduan Konten Komdigi RI**, **LBH APIK & Komnas Perempuan**, **LPSK (148)**, serta **SEJIWA 119 ext. 8**.

### B. Ruang Kerja Korban / Pelapor
5. **Beranda / Dashboard Adaptif (`/app`)** — `src/pages/Dashboard.jsx`
   - Menampilkan hero, CTA utama, statistik ringkas (jumlah bukti diamankan, jumlah tersegel OpenTimestamps, jumlah menunggu), kartu tindakan cepat sesuai peran, dan tabel 5 bukti terbaru yang tersinkronisasi secara *realtime*.
6. **Brankas Bukti Lokal (`/app/brankas`)** — `src/pages/Vault.jsx`
   - Menyeret/memilih banyak berkas bukti → hitung `SHA-256` → tanda tangan `ECDSA P-256` menggunakan kunci persisten non-extractable di IndexedDB → bangun Manifes JSON v2 (bergaya C2PA dengan `signer.fingerprint`) → simpan hanya metadata → catat `EVIDENCE_SEALED` ke `custody_log`.
   - Ekspor **Manifes JSON** (`.manifest.json`).
   - Unduh **Laporan PDF Pra-Forensik** (`jsPDF`, `src/lib/pdf.js`) lengkap dengan nomor referensi (`AMR-<8HEX>-<TAHUN>`), metadata, hash, sidik jari kunci, tanda tangan, panduan verifikasi bagi petugas, dan pernyataan batasan pra-forensik.
   - **Segel Waktu OpenTimestamps (`.ots`)**: hanya mengirim 32-byte digest SHA-256 ke calendar publik (`alice.btc`, `bob.btc`, `finney.eternitywall`), menyimpan `.ots`, dan mencatat `OTS_ANCHORED` di `custody_log`.
   - **Permintaan RFC 3161 (`.tsq`)**: membuat struktur ASN.1 DER `TimeStampReq` lokal dengan nonce 8-byte WebCrypto untuk dikirim ke TSA pilihan.
   - **Rotasi Kunci ECDSA**: menandai kunci lama `rotated` di IndexedDB & `user_keys`, lalu membangkitkan kunci non-extractable baru.
7. **Kasus Saya & Berbagi E2EE (`/app/kasus-saya`)** — `src/pages/MyCases.jsx`
   - Memilih metadata bukti dari Brankas, mengisi judul & ringkasan kronologi, menentukan penerima (`pendamping` / `penyidik`), masa berlaku (1–720 jam), dan batas buka (1–50 kali).
   - Mengenkripsi payload (metadata bukti + rantai custody terkait) dengan **AES-256-GCM** di klien, menyimpan `ciphertext_b64` + `iv_b64` ke `case_packages`, dan menghasilkan tautan `/app/kasus-masuk?pkg=<id>#k=<key_b64url>`.
   - Mengelola paket dibagikan: melihat jumlah pembukaan, status (`Aktif`, `Dicabut`, `Kedaluwarsa`, `Batas Habis`), dan tombol **Cabut Akses** seketika (`revoked_at`).
   - Memproses **Permintaan Akses Lanjutan** dari Pendamping/Penyidik (tombol **Setujui** / **Tolak** — hanya korban pemilik paket yang berwenang).
   - Memantau integritas **Rantai Custody** (`custody_log`) secara langsung.
8. **Respon Darurat / HUD (`/app/hud`)** — `src/pages/Hud.jsx`
   - Korban menempelkan pesan ancaman/pemerasan pelaku.
   - PII otomatis disamarkan (`redactPII`), lalu sistem mencari pasal di `legal_corpus` resmi dan memanggil dua model AI paralel: `hud` (taktik pelaku + 3 draf balasan pengulur waktu) dan `safeguard` (deteksi krisis psikologis berat / ancaman fisik langsung).
   - Jika `escalation.active = true`, sistem memunculkan spanduk peringatan darurat dengan rujukan langsung ke SAPA 129 & `/app/bantuan`.

### C. Ruang Kerja Pendamping Hukum & Penyidik Siber
9. **Kasus Masuk (`/app/kasus-masuk`)** — `src/pages/IncomingCases.jsx`
   - Membuka paket E2EE baik secara otomatis (saat mengklik tautan `?pkg=...#k=...`) maupun manual dengan menempel tautan.
   - Memanggil RPC `open_case_package` (validasi peran, status cabut, kedaluwarsa, kuota buka, dan inkremen `open_count` secara atomik di server), lalu mendekripsi lokal dengan kunci `#k=`.
   - Memverifikasi rantai `custodyLog`, menghitung **Merkle Root Lokal**, menyimpan paket aktif di `sessionStorage` (`amora_ai_active_incoming_case`), dan menyediakan pintasan ke Audit Forensik, Simulasi Sidang, serta Verifikator.
   - Menyediakan formulir **Permintaan Akses Lanjutan** (`case_access_requests`) kepada korban.
10. **Jalur Takedown & Pelacak SLA (`/app/takedown`)** — `src/pages/Takedown.jsx`
    - Tersedia untuk `korban` dan `pendamping`.
    - Menyusun rencana takedown terstruktur untuk 7 kategori platform (Meta, TikTok, X, Telegram, WhatsApp, Google, Situs Asing) dan 4 kategori insiden KBGO (NCII, Sextortion, Deepfake Seksual, Doxxing).
    - Pelacak status 5 tahap: `disusun → dilapor → ditanggapi → selesai / dieskalasi`.
    - Penghitung mundur **Tenggat SLA** (default 48 jam, dapat diatur 6–336 jam) dengan peringatan otomatis jika SLA terlewati (*overdue*).
    - Pencatatan nomor tiket laporan (`ticket_ref`), checklist langkah interaktif berprogres, tautan kanal resmi (Komdigi, SAPA 129, Patroli Siber, StopNCII), serta opsi *opt-in* statistik transparansi anonim.
11. **Audit Forensik (`/app/sandbox`)** — `src/pages/Sandbox.jsx` *(Khusus `penyidik`)*
    - Mengambil sumber data **hanya** dari paket `Kasus Masuk` yang sedang aktif (bukan brankas pribadi penyidik).
    - Menghitung **Merkle Root** secara lokal via WebCrypto sebagai sumber kebenaran (*source of truth*), lalu mengirim hanya `(sha256, captured_at, mime)` ke AI untuk menghasilkan skrip Python audit kronologi (urutan waktu, jeda > 48 jam, jam puncak) dan membandingkan Merkle Root AI vs Lokal secara eksplisit.
12. **Simulasi Sidang (`/app/uji-sidang`)** — `src/pages/Trial.jsx` *(Khusus `pendamping` & `penyidik`)*
    - Mengevaluasi paket bukti dari `Kasus Masuk` + ringkasan kronologi (terredaksi PII) + konteks `legal_corpus` resmi.
    - Menghasilkan skor kesiapan pembuktian (0–100%), daftar celah/keberatan penguji skeptis (`rendah` / `sedang` / `tinggi`), daftar tambalan paling mendesak, serta rujukan pasal resmi.

### D. Tata Kelola, Keamanan Perangkat, & Kepatuhan
13. **Asisten Hukum Bersumber Resmi (`/app/hukum`)** — `src/pages/LegalAssistant.jsx`
    - Mencari rujukan hukum **hanya** dari tabel `legal_corpus` yang sudah terverifikasi (menolak entri `TODO_ISI_DARI_SUMBER_RESMI` dan URL non-HTTPS).
    - Jika korpus kosong atau tidak ada kecocokan, sistem **wajib menjawab "Tidak ditemukan"** (anti-halusinasi pasal).
14. **Admin Undangan Lembaga (`/app/admin`)** — `src/pages/Admin.jsx` *(Khusus `admin`)*
    - Menerbitkan kode undangan sekali pakai berformat `AMR-<ROL>-<TOKEN_WEBCRYPTO>` dengan nama lembaga dan masa berlaku (1–30 hari).
    - Memantau status undangan (`Aktif`, `Terpakai`, `Kedaluwarsa`, `Dicabut`) dan mencabut undangan aktif sewaktu-waktu.
15. **Pengaturan Keamanan & Inklusi (`/app/keamanan`)** — `src/pages/SecuritySettings.jsx`
    - **Mode Penyamaran & Auto-Lock** (`src/components/DisguiseOverlay.jsx`): mengubah layar menjadi **Kalkulator** atau **Catatan Harian** yang berfungsi nyata; membuka kembali dengan mengetik PIN (4–12 digit, di-hash SHA-256 + salt acak) lalu menekan `=` (Kalkulator) atau tombol *Cari* (Catatan). Auto-lock otomatis setelah diam 1–60 menit (default 5 menit) atau kunci instan dari sidebar.
    - **Cadangan Lokal Terenkripsi**: ekspor dan pulihkan metadata (`evidence`, `takedownCases`, `custodyLog`) menggunakan **PBKDF2 (SHA-256, 310.000 iterasi, salt 128-bit) + AES-256-GCM (IV 96-bit)**.
    - **Inklusi & Aksesibilitas**: pilihan bahasa (`Bahasa Indonesia Standar`, `Bahasa Indonesia Sederhana / Ramah Trauma`, `English`) via `src/lib/i18n.jsx`, serta **Mode Hemat Data** (*data saver*).
    - **Penukaran Kode Undangan**: bagi akun `korban` terdaftar yang memiliki kode undangan resmi lembaga.
    - **Manajemen & Rotasi Kunci ECDSA P-256**.
16. **Privasi & Kendali Data UU PDP (`/app/privasi`)** — `src/pages/Privacy.jsx`
    - Kelola persetujuan granular (`consent_log`) versi `UU-PDP-2026.1` untuk 3 tujuan: `metadata_preservation`, `ai_redacted_analysis`, dan `transparency_optin`.
    - Ringkasan DPIA transparan.
    - **Hak Penghapusan Permanen**: mengetik `HAPUS` akan menjalankan RPC `delete_my_account_and_data()` di server + `panicWipe()` lokal + `signOut()`.
17. **Keluar Cepat / Panic Wipe Global (`QuickExit.jsx`)**
    - Aktif di seluruh rute `/app/*`. Dipicu oleh tombol melayang **Keluar cepat** atau menekan tombol **`Esc` 2x dalam 700 ms**.
    - Menjalankan `panicWipe()` (< 1 detik): menghapus `sessionStorage`, `localStorage`, seluruh **IndexedDB** (termasuk kunci ECDSA), **Cache Storage**, melepas **Service Worker**, memanggil `supabase.auth.signOut({ scope: 'local' })`, lalu mengalihkan peramban ke situs netral (`https://www.google.com`) via `window.location.replace()` agar tidak tersisa di riwayat *Back*.

---

## 4. Alur Lengkap Sistem (End-to-End Workflows)

### Alur 1: Autentikasi, Pendaftaran Publik, Mode Tamu, & Eskalasi Peran via Undangan Lembaga

```mermaid
flowchart TD
  Start["Pengguna membuka /masuk atau /daftar"] --> Choice{"Pilih Aksi"}

  Choice -- "Daftar Publik" --> ValPW["Validasi Email & Kata Sandi\n(min 8 char, tolak sandi umum/berulang)"]
  ValPW --> SupaSignUp["supabase.auth.signUp()"]
  SupaSignUp --> TriggerRole["Trigger DB: handle_new_user()\nPaksa profiles.role = 'korban'"]
  TriggerRole --> HasInv{"Ada Kode Undangan?"}
  HasInv -- "Ya & Sesi Aktif" --> RedeemRPC["RPC SECURITY DEFINER:\nredeem_invite(p_code)"]
  RedeemRPC --> CheckInv{"Valid, Belum Dipakai,\nBelum Dicabut, Belum Expired?"}
  CheckInv -- "Ya" --> UpgradeRole["Set bypass_role_guard='on'\nUPDATE profiles.role = v_inv.role\nTandai used_at & used_by"]
  CheckInv -- "Tidak" --> RejectInv["Tolak kode undangan\n(Akun tetap 'korban')"]
  HasInv -- "Tidak" --> ForceRelogin["signOut() otomatis → Arahkan ke /masuk"]
  UpgradeRole --> ForceRelogin

  Choice -- "Masuk Akun" --> SignIn["supabase.auth.signInWithPassword()"]
  SignIn --> AuthOK{"Kredensial Valid?"}
  AuthOK -- "Tidak" --> Deny["TOLAK AKSES\n(Tidak ada fallback ke Mode Tamu)"]
  AuthOK -- "Ya" --> SyncRole["Baca role dari tabel profiles (server)\n& daftarkan kunci publik ke user_keys"]
  SyncRole --> EnterApp["Masuk /app sesuai allowedRoutes peran"]

  Choice -- "Tombol Mode Tamu" --> Guest["Buat sesi lokal guest-<hex>\nrole='korban', is_guest=true\nSimpan di localStorage"]
  Guest --> EnterApp
```

**Penjelasan Langkah Demi Langkah:**
1. **Pendaftaran Publik (`/daftar`)**: Pengguna mengisi nama panggilan (boleh samaran), email, kata sandi (wajib lolos `validatePassword`: minimal 8 karakter, maksimal 128 karakter, menolak 40+ sandi umum dan pola berurutan/berulang), serta opsional kode undangan lembaga.
2. **Paksaan Peran Server**: Saat baris baru masuk ke `auth.users`, trigger `on_auth_user_created` → `handle_new_user()` otomatis menulis `profiles.role = 'korban'`, mengabaikan segala metadata peran dari klien.
3. **Penukaran Kode Undangan**:
   - **Admin** membuat kode undangan sekali pakai di `/app/admin` (`institution_invites`) dengan format `AMR-<ROL>-<RANDOM>`.
   - **Calon Pendamping/Penyidik** dapat memasukkan kode saat mendaftar atau setelah login di `/app/keamanan` → *Tukar Kode Undangan Lembaga*.
   - Fungsi server `redeem_invite(p_code)` mengunci baris (`FOR UPDATE`), memeriksa keberadaan, `revoked_at`, `used_at`, dan `expires_at`, menandai terpakai, lalu mengaktifkan `amora.bypass_role_guard = 'on'` hanya dalam transaksi tersebut untuk mengubah `profiles.role`.
4. **Login Ketat**: Jika email/sandi salah, akses langsung ditolak tanpa fallback ke mode demo. Setelah login sukses, `syncProfileRole()` membaca peran otoritatif dari tabel `profiles` dan memastikan kunci publik ECDSA perangkat terdaftar di `user_keys`.
5. **Mode Tamu**: Hanya aktif jika pengguna menekan tombol terpisah *"Masuk Mode Tamu (Lokal di Perangkat Ini)"*. Spanduk `MODE TAMU` tampil permanen selama sesi.

---

### Alur 2: Preservasi Bukti Digital di Brankas Bukti (T0 → T1 → T2)

```mermaid
sequenceDiagram
  actor Korban
  participant Vault as Brankas Bukti (Browser)
  participant WebCrypto as Web Crypto API + IndexedDB
  participant Store as Store (Supabase / Lokal)
  participant Custody as Chain of Custody (custody_log)
  participant OTS as OpenTimestamps Calendar

  Korban->>Vault: Pilih/seret berkas bukti asli (foto/video/chat)
  Note over Vault,WebCrypto: T0 — 100% Lokal di Perangkat (Zero-Upload)
  Vault->>WebCrypto: sha256File(file) → digest 64-hex
  Vault->>WebCrypto: getOrCreateSigningKey() (ECDSA P-256, extractable=false)
  WebCrypto-->>Store: Upsert kunci publik & fingerprint ke user_keys (jika cloud)
  Vault->>WebCrypto: sign("2|<sha256>|<iso8601>|<fingerprint>")
  Vault->>Vault: buildManifest() (JSON bergaya C2PA + signer.fingerprint)
  Vault->>Store: addEvidence(hanya metadata, hash, sig, manifest)
  Vault->>Custody: appendCustodyEvent("EVIDENCE_SEALED")

  Note over Korban,Vault: T1 — Ekspor Lampiran Publik
  Korban->>Vault: Klik "Manifes JSON" / "Laporan PDF"
  Vault-->>Korban: Unduh <nama>.manifest.json / laporan-praforensik-<hash8>.pdf

  Note over Korban,OTS: T2 — Bukti Waktu Independen
  Korban->>Vault: Klik "Segel Bitcoin (.ots)" atau "RFC 3161 (.tsq)"
  alt OpenTimestamps (.ots)
    Vault->>OTS: POST 32-byte digest SHA-256 (bukan berkas asli)
    OTS-->>Vault: Respons calendar pending attestation
    Vault->>Store: patchEvidence({ ots: base64 })
    Vault->>Custody: appendCustodyEvent("OTS_ANCHORED")
    Vault-->>Korban: Unduh berkas <nama>.ots
  else RFC 3161 (.tsq)
    Vault->>WebCrypto: Bangun ASN.1 DER TimeStampReq + nonce 8-byte
    Vault-->>Korban: Unduh berkas <nama>.tsq
  end
```

---

### Alur 3: Berbagi Paket Kasus E2EE (Korban → Pendamping / Penyidik), Pencabutan, & Akses Lanjutan

```mermaid
sequenceDiagram
  actor Korban
  participant MyCases as Kasus Saya (/app/kasus-saya)
  participant Crypto as WebCrypto (AES-256-GCM)
  participant DB as Supabase (case_packages & case_access_requests)
  participant Incoming as Kasus Masuk (/app/kasus-masuk)
  actor Petugas as Pendamping / Penyidik

  Korban->>MyCases: Pilih bukti, peran penerima, kedaluwarsa, max_opens
  MyCases->>Crypto: generateKey(AES-256-GCM) + IV 96-bit
  Crypto-->>MyCases: ciphertext_b64 + iv_b64 + keyFragment (#k=...)
  MyCases->>DB: INSERT case_packages (HANYA ciphertext_b64 & iv_b64)
  MyCases->>DB: append_custody_log("PACKAGE_SHARED_E2EE")
  MyCases-->>Korban: Tautan /app/kasus-masuk?pkg=<id>#k=<keyFragment>

  Korban-->>Petugas: Kirim tautan lewat kanal aman (Signal/WA/tatap muka)
  Petugas->>Incoming: Buka tautan atau tempel di form Kasus Masuk
  Incoming->>DB: RPC open_case_package(p_package_id)
  Note over DB: Validasi atomik (FOR UPDATE):<br/>peran sesuai, belum dicabut,<br/>belum kedaluwarsa, open_count < max_opens<br/>→ open_count = open_count + 1
  DB-->>Incoming: Kembalikan ciphertext_b64 & iv_b64
  Incoming->>Crypto: decryptCasePackage(ct, iv, keyFragment dari #k=)
  Incoming->>DB: append_custody_log("PACKAGE_OPENED")
  Incoming->>Incoming: Verifikasi custodyLog & hitung Merkle Root Lokal<br/>Simpan di sessionStorage (activeIncomingCase)

  opt Korban Mencabut Akses
    Korban->>MyCases: Klik "Cabut Akses"
    MyCases->>DB: UPDATE case_packages SET revoked_at = now()
    MyCases->>DB: append_custody_log("PACKAGE_REVOKED")
  end

  opt Petugas Meminta Akses Lanjutan
    Petugas->>Incoming: Kirim alasan perpanjangan
    Incoming->>DB: INSERT case_access_requests (status='pending')
    Korban->>MyCases: Klik "Setujui" atau "Tolak"
    MyCases->>DB: RPC decide_access_request(req_id, approve)
    Note over DB: Hanya owner_id yang boleh memutus.<br/>Jika disetujui: revoked_at=NULL,<br/>tambah max_opens & perpanjang expires_at.
  end
```

---

### Alur 4: Verifikasi Integritas 4 Lapisan (Publik & Internal)

Tersedia di `/verifikasi` (publik tanpa login) dan `/app/verifikator` (internal semua peran).

```mermaid
flowchart LR
  In1["1. Berkas Bukti Asli\n(Wajib)"] --> Engine["Mesin Verifikasi Lokal\n(100% di Peramban)"]
  In2["2. Manifes JSON\n(.manifest.json · Wajib)"] --> Engine
  In3["3. Bukti Waktu\n(.ots atau .tsr · Opsional)"] --> Engine

  Engine --> L1["Lapis 1: Keutuhan SHA-256\nCocokkan sha256(berkas) == manifest.hash"]
  Engine --> L2["Lapis 2: Tanda Tangan ECDSA P-256\nVerifikasi sig ES256, keterikatan payload[1]==hash,\n& kecocokan signer.fingerprint"]
  Engine --> L3["Lapis 3: Registri Kunci (user_keys)\nCek status fingerprint di Supabase/lokal:\nactive / rotated / unregistered"]
  Engine --> L4["Lapis 4: Bukti Waktu\nParse header OTS (Pending / Confirmed Blok #N)\natau cek digest di ASN.1 DER RFC 3161 (.tsr)"]
```

---

### Alur 5: Chain of Custody (Append-Only Hash Chain)

1. Setiap peristiwa penting (*event*) pada bukti atau paket kasus dicatat berurutan (`seq = 1, 2, 3, ...`) dengan aksi standar:
   - `EVIDENCE_SEALED` (Korban menyegel berkas di Brankas)
   - `OTS_ANCHORED` (Korban menyegel digest ke OpenTimestamps)
   - `PACKAGE_SHARED_E2EE` (Korban membuat paket berbagi E2EE)
   - `PACKAGE_OPENED` (Pendamping/Penyidik membuka paket)
   - `PACKAGE_REVOKED` (Korban mencabut akses paket)
   - `ACCESS_EXTENSION_APPROVED` / `ACCESS_EXTENSION_REJECTED` (Keputusan perpanjangan akses)
2. Entri pertama memakai `prev_hash = 000...000` (64 karakter nol).
3. Setiap entri berikutnya menghitung:
   $$\text{entry\_hash} = \text{SHA-256}(\text{prev\_hash} \mid \text{case\_ref} \mid \text{action} \mid \text{actor\_role} \mid \text{created\_at} \mid \text{metadata})$$
4. Di server Supabase, penambahan baris **hanya** melalui RPC `append_custody_log` (`SECURITY DEFINER`). Segala upaya `UPDATE` atau `DELETE` diblokir secara absolut oleh trigger `trg_block_custody_mutation`.
5. Integritas rantai dapat diverifikasi kapan saja di klien (`verifyCustodyChain` di `src/lib/custody.js`) maupun di server (`verify_custody_chain(p_case_ref)`). Jika satu entri diubah atau dihapus, sistem langsung melaporkan nomor urutan `brokenAtSeq`.

---

### Alur 6: Respon Darurat (HUD) & Deteksi Eskalasi Krisis

```mermaid
flowchart TD
  Paste["Korban menempel pesan ancaman di /app/hud"] --> LocalLegal["Cari kecocokan pasal di legal_corpus resmi\n(searchLegalCorpus)"]
  LocalLegal --> Redact["Redaksi PII di Klien (redactPII):\nNIK, Telepon, Email, Rekening, IP, Token URL"]
  Redact --> CallAI["Panggil runAI('hud', { text, corpusContext })"]
  CallAI --> Parallel1["Model 1: hud (gpt-oss-20b)\n• Taktik tekanan pelaku\n• Rujukan pasal HANYA dari korpus\n• Tepat 3 draf balasan pengulur waktu"]
  CallAI --> Parallel2["Model 2: safeguard (gpt-oss-safeguard-20b)\n• Deteksi krisis psikologis berat\n• Deteksi ancaman fisik langsung"]
  Parallel1 --> Render["Tampilkan Kartu Hasil + Label AI/SIMULASI"]
  Parallel2 --> CheckEsc{"escalation.active == true?"}
  CheckEsc -- "Ya" --> Alert["Tampilkan Banner Jalur Darurat Aktif\nRujukan SAPA 129 (129 / WA 08111-129-129) & /app/bantuan"]
  CheckEsc -- "Tidak" --> Render
```

---

### Alur 7: Jalur Takedown, Pelacak Status Kasus & SLA, serta Opt-in Transparansi

1. **Input Kasus (`/app/takedown`)**: Korban atau Pendamping memilih platform (7 opsi), kategori insiden KBGO (4 opsi), target tenggat SLA (6–336 jam, default 48 jam), opsional username publik pelaku, konteks singkat non-pribadi, dan kotak centang *opt-in* statistik anonim transparansi.
2. **Penyusunan Rencana**: Sistem memanggil `runAI('takedown', ...)` (dengan PII terredaksi) untuk menghasilkan ringkasan kebijakan platform, daftar kanal pelaporan resmi (Platform, Proteksi Hash `StopNCII.org`, Layanan Publik RI `Komdigi`, `SAPA 129`, `Patroli Siber`), syarat bukti, dan langkah checklist bertahap (`Pra-Pelaporan` → `Takedown Platform` → `Kanal Publik RI` → `Eskalasi & Arsip`).
3. **Penyimpanan & Opt-in**: Kasus disimpan ke `takedown_cases` (atau lokal jika tamu) dengan status awal `disusun` dan `sla_due_at`. Jika pengguna mencentang *opt-in*, sistem mengirim hanya `(platform, incident_type, status, reported_month)` ke `transparency_optin` tanpa identitas apa pun.
4. **Siklus Hidup Status & SLA**:
   - Pengguna dapat memindahkan status melalui 5 tahap: **`disusun` → `dilapor` → `ditanggapi` → `selesai`** atau **`dieskalasi`**.
   - Pengguna mencatat nomor tiket laporan (`ticket_ref`) dan mencentang progres langkah checklist.
   - Jika `now > sla_due_at` dan status belum `selesai`, antarmuka menampilkan peringatan merah **Pengingat SLA Terlewati** dan mengarahkan pengguna untuk mengubah status ke `dieskalasi` serta menghubungi tautan eskalasi resmi.

---

### Alur 8: Audit Forensik (Merkle Root) & Simulasi Sidang

Kedua modul ini beroperasi **eksklusif** atas paket kasus yang telah didekripsi di `/app/kasus-masuk` (`sessionStorage.amora_ai_active_incoming_case`). Jika belum ada paket aktif, pengguna diarahkan membuka Kasus Masuk terlebih dahulu.

1. **Audit Forensik (`/app/sandbox` — Khusus `penyidik`)**:
   - Mengambil daftar metadata `(sha256, captured_at, mime)` dari paket kasus masuk.
   - Menghitung **Merkle Root Lokal** via WebCrypto (`merkleRoot()`: `sha256(bytes(left) || bytes(right))`, simpul ganjil diduplikasi).
   - Memanggil `runAI('sandbox', { evidence })` untuk membuat skrip Python audit kronologi (urutan waktu, jeda > 48 jam, jam puncak) dan menghitung Merkle Root versi AI.
   - Menampilkan perbandingan berdampingan: **Merkle Root Lokal (Sumber Kebenaran)** vs **Output AI/SIMULASI** dengan indikator `COCOK` atau `TIDAK COCOK — Percayai Hasil Lokal!`.
2. **Simulasi Sidang (`/app/uji-sidang` — Khusus `pendamping` & `penyidik`)**:
   - Mengambil daftar metadata bukti & ringkasan kronologi dari paket kasus masuk.
   - Mencari rujukan pasal dari `legal_corpus` resmi, meredaksi PII pada ringkasan, lalu memanggil `runAI('trial', ...)` (model utama `gpt-oss-120b`).
   - Menampilkan **Skor Kesiapan Pembuktian (0–100%)**, rujukan pasal resmi, daftar **Celah Pembuktian** (tingkat keparahan `rendah`/`sedang`/`tinggi`), dan daftar **Tambalan Paling Mendesak**.

---

### Alur 9: Asisten Hukum Bersumber Resmi (Anti-Halusinasi)

1. **Pengisian Korpus oleh Admin/Operator**:
   - Menyiapkan berkas JSON pasal dari sumber resmi pemerintah (JDIH / `peraturan.bpk.go.id` / Lembaran Negara RI).
   - Menjalankan `node scripts/import_legal_corpus.mjs <file.json>`.
   - Skrip **menolak keras** setiap baris yang masih mengandung penanda `TODO_ISI_DARI_SUMBER_RESMI` atau `official_url` yang tidak diawali `https://`.
   - Baris valid di-upsert ke tabel `legal_corpus` (baca publik, tulis khusus `admin`/service role).
2. **Pencarian oleh Pengguna (`/app/hukum`)**:
   - `searchLegalCorpus(query)` membaca `legal_corpus`, menyaring ulang dengan `isOfficialCorpusEntry()`, menokenisasi kata kunci (≥ 3 karakter), dan memberi skor relevansi (maksimal 5 hasil teratas).
   - Jika korpus kosong atau tidak ada skor > 0, sistem mengembalikan `{ found: false, message: 'Tidak ditemukan...' }` — **tidak pernah mengarang pasal**.

---

### Alur 10: Dashboard Transparansi Publik (k-Anonymity ≥ 5)

1. Pengumpulan data bersifat **100% sukarela (opt-in)** dari halaman Takedown ke tabel `transparency_optin`.
2. Kebijakan RLS tabel `transparency_optin` bersifat **insert-only** (`for insert with check (true)` tanpa kebijakan `SELECT`), sehingga baris mentah tidak pernah dapat dibaca langsung oleh klien mana pun.
3. Halaman `/transparansi` memanggil RPC `get_transparency_aggregates()` (`SECURITY DEFINER`) yang menegakkan **k-anonymity ≥ 5**:
   - Jika total baris < 5 → sembunyikan seluruh statistik (`totalHidden: true`).
   - Kelompok platform atau status dengan `COUNT(*) < 5` dihapus dari hasil dan hanya dilaporkan sebagai angka `suppressedGroups`.
4. Pengguna publik dapat mengunduh **CSV Agregat Anonim** (`buildTransparencyCsv`) yang kembali memfilter hanya kelompok dengan `case_count >= 5`.

---

### Alur 11: Keamanan Fisik Perangkat — Panic Wipe, Mode Penyamaran, Cadangan Terenkripsi, & Rotasi Kunci

1. **Panic Wipe (`Keluar cepat` / `Esc` 2x dalam 700 ms)**:
   - Hanya muncul di rute `/app/*` (`QuickExit.jsx`).
   - Menjalankan `panicWipe()` dengan batas waktu ketat (< 1 detik, race async 650 ms):
     1. `sessionStorage.clear()` & `localStorage.clear()` seketika.
     2. `supabase.auth.signOut({ scope: 'local' })`.
     3. Menghapus seluruh IndexedDB (`amora_keystore_v1`, `amora_offline_v1`, dan seluruh DB yang terdeteksi).
     4. Menghapus seluruh Cache Storage PWA.
     5. Melepas (*unregister*) seluruh Service Worker.
     6. `window.location.replace('https://www.google.com')`.
2. **Mode Penyamaran & Auto-Lock (`DisguiseOverlay.jsx` + `/app/keamanan`)**:
   - Pengguna memilih tampilan **Kalkulator** atau **Catatan Harian**, menetapkan PIN 4–12 digit (disimpan sebagai `SHA-256(pinSalt | pin)`), dan durasi auto-lock (1–60 menit).
   - Ketika timer idle habis atau pengguna menekan **Kunci Penyamaran** di sidebar, layar tertutup overlay penyamaran yang berfungsi nyata (kalkulator benar-benar menghitung tanpa `eval()`, catatan benar-benar bisa diedit).
   - Membuka kembali: masukkan PIN lalu tekan `=` (Kalkulator) atau tombol *Cari* (Catatan).
3. **Cadangan Lokal Terenkripsi**:
   - **Ekspor**: Pengguna memasukkan frasa sandi kuat (lolos `validatePassword`). Sistem menggabungkan `evidence`, `takedownCases`, dan `custodyLog`, menurunkan kunci AES-256 via `PBKDF2(SHA-256, 310.000 iterasi, salt 16 byte)`, mengenkripsi dengan `AES-256-GCM` (IV 12 byte), lalu mengunduh berkas `.json` berformat `amora-encrypted-backup-v1`.
   - **Pulihkan**: Pengguna mengunggah berkas `.json` cadangan + frasa sandi → dekripsi 100% lokal → metadata bukti dipulihkan ke Brankas.
4. **Rotasi Kunci ECDSA P-256**:
   - Menandai kunci aktif lama sebagai `rotated` (`revoked_at = now`) di IndexedDB dan tabel `user_keys` Supabase, lalu membangkitkan pasangan kunci ECDSA P-256 non-extractable baru dan mendaftarkannya. Bukti lama tetap dapat diverifikasi dengan status *"Kunci Terdaftar (Telah Dirotasi)"*.

---

### Alur 12: Kepatuhan UU PDP (Consent Log & Hak Penghapusan Permanen)

1. **Pencatatan Persetujuan (`/app/privasi`)**:
   - Setiap perubahan status persetujuan (`metadata_preservation`, `ai_redacted_analysis`, `transparency_optin`) dicatat sebagai entri baru di tabel `consent_log` (atau lokal jika tamu) dengan `policy_version = 'UU-PDP-2026.1'` dan cap waktu.
2. **Hak Penghapusan Permanen**:
   - Pengguna mengetik `HAPUS` dan menekan tombol hapus permanen.
   - Untuk akun cloud, sistem memanggil RPC `delete_my_account_and_data()` (`SECURITY DEFINER`) yang menghapus seluruh baris milik `auth.uid()` pada tabel: `case_access_requests`, `case_packages`, `evidence`, `takedown_cases`, `user_keys`, `consent_log`, dan `profiles`.
   - Dilanjutkan dengan `panicWipe({ redirect: false })` untuk menyapu bersih seluruh data lokal dan kunci IndexedDB, lalu `signOut()`.

---

### Alur 13: Pipeline Layanan AI Server-Side & Fallback

```mermaid
flowchart LR
  Client["Klien (src/lib/ai.js)\nRedaksi PII Lapis 1"] --> TryEdge{"Pengguna Login\n(Ada JWT Sesi)?"}
  TryEdge -- "Ya" --> Edge["1. Supabase Edge Function: ai-proxy\n• Verifikasi JWT (401 jika tidak sah)\n• Rate Limit 20 req / 5 mnt per user (429)\n• Redaksi PII Lapis 2\n• Validasi JSON Schema Strict\n• Tanpa log isi pesan"]
  Edge -- "Gagal / Tidak tersedia" --> LocalAPI["2. Fallback: /api/ai\n(Vercel Serverless / Vite Dev)\n• Rate Limit IP\n• Redaksi PII + JSON Schema Strict"]
  TryEdge -- "Tidak (Tamu)" --> LocalAPI
  Edge -- "Sukses" --> Groq["Groq API\nChain Model: preferred → fallback\n(gpt-oss-20b / 120b / safeguard / qwen3.8-27b)"]
  LocalAPI -- "Sukses" --> Groq
  Groq --> OutAI["Respons JSON + ai_label: 'AI'"]
  LocalAPI -- "Gagal / Offline / Tanpa API Key" --> Mock["3. Fallback Simulasi Lokal (MOCK)\nRespons JSON + ai_label: 'SIMULASI'"]
```

---

### Alur 14: Sinkronisasi Realtime & Mode Offline-First (PWA)

1. **Sinkronisasi Multi-Tab & Cloud (`src/lib/store.js`)**:
   - Untuk pengguna cloud, sistem berlangganan saluran **Supabase Realtime** (`postgres_changes`) pada tabel `evidence` dan `takedown_cases` (beserta `REPLICA IDENTITY FULL`).
   - Untuk sinkronisasi antar-tab di peramban yang sama (termasuk Mode Tamu), sistem memakai `BroadcastChannel('amora-local-sync')` dan `window.addEventListener('storage')`.
2. **PWA Offline-First (`public/sw.js` & `public/manifest.webmanifest`)**:
   - Service Worker (`amora-shell-v2`) hanya melakukan *caching* aset statis shell aplikasi (`/`, `/index.html`, `/favicon.svg`, `/manifest.webmanifest`) dengan strategi *network-first / cache-fallback*.
   - Service Worker **secara eksplisit dilarang** menyimpan cache respons `/api/`, `/functions/v1/`, `supabase.co`, dan `opentimestamps.org` agar data sensitif dan sesi autentikasi tidak pernah tersimpan di Cache Storage.

---

## 5. Arsitektur Basis Data, RLS, Trigger, & Fungsi Server (Supabase)

Seluruh skema didefinisikan di `supabase/migrations/202612070001_amora_security_full.sql`.

### 5.1 Tabel & Kebijakan Row Level Security (RLS)

| Tabel | Fungsi | Kebijakan RLS & Proteksi Server |
|---|---|---|
| `profiles` | Profil pengguna & peran otoritatif (`korban`, `pendamping`, `penyidik`, `admin`) | `SELECT` & `UPDATE` hanya milik sendiri (`auth.uid() = id`). Trigger `trg_guard_profile_role_change` **memblokir** perubahan kolom `role` dari klien. Trigger `on_auth_user_created` memaksa peran awal = `korban`. |
| `institution_invites` | Kode undangan sekali pakai untuk `pendamping` / `penyidik` | `ALL` khusus `admin` (`current_user_role() = 'admin'`). Penukaran hanya via RPC `redeem_invite`. |
| `user_keys` | Registri kunci publik ECDSA P-256 + `fingerprint` + status (`active`/`rotated`/`revoked`) | `SELECT` publik (untuk verifikasi `/verifikasi`), `INSERT`/`UPDATE` hanya pemilik (`auth.uid() = user_id`). |
| `evidence` | Metadata bukti pra-forensik (hash, sig, manifest, ots, signer_fingerprint) | `ALL` hanya pemilik (`auth.uid() = user_id`). Berkas asli tidak pernah disimpan. |
| `takedown_cases` | Rencana takedown, checklist, status 5-tahap, SLA, & tiket | `ALL` hanya pemilik (`auth.uid() = user_id`). |
| `case_packages` | Paket berbagi E2EE (hanya `ciphertext_b64` + `iv_b64`, batas buka, kedaluwarsa, `revoked_at`) | `ALL` hanya pemilik (`auth.uid() = owner_id`). Pembukaan oleh penerima hanya lewat RPC `open_case_package`. |
| `case_access_requests` | Permintaan perpanjangan akses dari Pendamping/Penyidik | `INSERT` khusus `pendamping`/`penyidik`; `SELECT` hanya pemohon atau pemilik paket. Keputusan hanya via RPC `decide_access_request`. |
| `custody_log` | Log Chain of Custody append-only berantai hash SHA-256 | `SELECT` oleh aktor atau peran lembaga (`pendamping`/`penyidik`/`admin`). `INSERT` hanya via RPC `append_custody_log`. Trigger `trg_block_custody_mutation` **menolak mutlak `UPDATE` & `DELETE`**. |
| `legal_corpus` | Korpus pasal hukum resmi bersumber JDIH (wajib HTTPS) | `SELECT` publik; `ALL` tulis khusus `admin`. |
| `consent_log` | Log persetujuan granular UU PDP (`UU-PDP-2026.1`) | `ALL` hanya pemilik (`auth.uid() = user_id`). |
| `transparency_optin` | Laporan opt-in anonim untuk statistik transparansi | **Insert-only** (`FOR INSERT WITH CHECK (true)`). Tidak ada kebijakan `SELECT` — pembacaan hanya agregat `k ≥ 5` via RPC `get_transparency_aggregates`. |

### 5.2 Daftar Fungsi Server (`SECURITY DEFINER` RPC)

| Fungsi RPC | Tujuan & Jaminan Keamanan |
|---|---|
| `current_user_role()` | Mengembalikan peran otoritatif pengguna saat ini dari `profiles`. |
| `redeem_invite(p_code)` | Menukar kode undangan sekali pakai secara atomik (`FOR UPDATE`) dan mengubah `profiles.role`. |
| `open_case_package(p_package_id)` | Memvalidasi peran, status cabut, kedaluwarsa, dan kuota buka secara atomik (`FOR UPDATE`), lalu menaikkan `open_count`. |
| `decide_access_request(p_request_id, p_approve)` | Memastikan hanya `owner_id` (korban) yang dapat menyetujui/menolak perpanjangan akses; jika disetujui, otomatis menghapus `revoked_at`, menambah `max_opens`, dan memperpanjang `expires_at`. |
| `append_custody_log(p_case_ref, p_action, p_metadata)` | Menambah entri baru ke `custody_log` dan menghitung `entry_hash` SHA-256 di server via `pgcrypto`. |
| `verify_custody_chain(p_case_ref)` | Memverifikasi seluruh mata rantai `prev_hash` untuk suatu `case_ref` di server. |
| `get_transparency_aggregates()` | Mengembalikan agregat statistik publik dengan penegakan ketat `HAVING COUNT(*) >= 5` (k-anonymity). |
| `delete_my_account_and_data()` | Melaksanakan hak penghapusan UU PDP dengan menghapus seluruh data milik `auth.uid()` di 7 tabel. |

---

## 6. Spesifikasi Kriptografi & Model Ancaman

### 6.1 Ringkasan Primitif Kriptografi (`docs/CRYPTO.md`)
- **Hash Berkas & Rantai**: `SHA-256` (W3C Web Crypto API di klien, `pgcrypto` di server).
- **Tanda Tangan Digital**: `ECDSA P-256` (`ES256`, `SHA-256`), `extractable: false`, tersimpan di IndexedDB (`amora_keystore_v1`), payload v2: `2|<sha256>|<iso8601>|<fingerprint>`.
- **Sidik Jari Kunci**: `SHA-256` dari JWK publik kanonik (`{ crv, kty, x, y }`).
- **Bukti Waktu**: OpenTimestamps (`.ots`, 32-byte digest ke calendar publik, verifikasi lokal *Pending* / *BitcoinBlockHeaderAttestation*) & RFC 3161 (`.tsq`/`.tsr`, ASN.1 DER + nonce 8-byte WebCrypto).
- **Enkripsi Paket Kasus E2EE**: `AES-256-GCM` dengan IV acak 96-bit; kunci mentah 256-bit hanya di fragmen URL `#k=...`.
- **Cadangan Lokal Terenkripsi**: `PBKDF2` (`SHA-256`, `310.000` iterasi, salt 128-bit) + `AES-256-GCM` (IV 96-bit).
- **Keacakan Kriptografis**: Seluruh token, salt, IV, nonce, dan ID acak memakai `crypto.getRandomValues()` / `crypto.randomUUID()` (tanpa `Math.random()`).

### 6.2 Ringkasan Model Ancaman & Mitigasi (`docs/THREAT_MODEL.md`)

| Ancaman | Mitigasi Terimplementasi |
|---|---|
| Pelaku memeriksa perangkat korban secara fisik | Panic Wipe penuh (`Keluar cepat` / `Esc` 2x, < 1 detik) + Mode Penyamaran (Kalkulator/Catatan nyata) + PIN + Auto-Lock. |
| Eskalasi hak akses (pelaku mendaftar sebagai Penyidik/Pendamping) | Pendaftaran publik dipaksa `korban` oleh trigger; mutasi `profiles.role` diblokir trigger; peran lembaga hanya via kode undangan sekali pakai (`redeem_invite`). |
| Kompromi server / kebocoran basis data | Zero-upload berkas asli; paket kasus E2EE AES-256-GCM (kunci hanya di `#k=...`); transparansi `k-anonymity ≥ 5` (insert-only). |
| Manipulasi riwayat bukti (*tampering*) | SHA-256 + ECDSA P-256 non-extractable + OpenTimestamps/RFC 3161 + `custody_log` append-only berantai hash + verifikasi silang Merkle root lokal vs AI. |
| Kebocoran PII ke penyedia AI pihak ketiga | Redaksi PII ganda (klien & server `ai-proxy`), autentikasi JWT, rate limiting 20 req/5 menit, validasi JSON ketat, tanpa log isi pesan, serta semua fitur inti bekerja penuh tanpa AI. |
| Halusinasi pasal hukum | Asisten Hukum hanya mengutip dari `legal_corpus` resmi (menolak placeholder & non-HTTPS) dan wajib menjawab "tidak ditemukan" bila tidak cocok. |
