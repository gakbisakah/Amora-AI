# Laporan Quality Assurance & Pengujian Otomatis — Amora AI

**Tanggal Eksekusi:** 8 Desember 2026  
**Perintah Verifikasi Terpadu:** `npm run verify:all`  
**Status Rangkaian Otomatis Lokal:** `PASS` (exit code 0)  
**Catatan Kejujuran Pengujian:** Pengujian RLS PostgreSQL langsung terhadap instance Supabase lokal berstatus `BLOCKED` karena tidak ada instance Supabase lokal (Docker/CLI) yang berjalan di lingkungan pengujian ini. Tidak ada pengujian yang dilewati secara diam-diam ataupun dilaporkan `PASS` tanpa eksekusi nyata.

---

## Ringkasan Eksekusi Perintah

| Tahap | Perintah | Hasil | Bukti / Keluaran |
|---|---|---|---|
| **Lint** | `npm run lint` | `PASS` | `eslint src api scripts tests` — 0 error, 0 warning |
| **Unit Tests** | `npm run test:unit` | `PASS` | 3 berkas uji, 11/11 lulus (`crypto.test.js`, `security.test.js`, `custody_legal_takedown.test.js`) |
| **Integration Tests** | `npm run test:integration` | `PASS` | 1 berkas uji, 5/5 lulus (`tests/integration/workflows.test.js`) |
| **Production Build** | `npm run build` | `PASS` | `vite build` sukses (19.00s), 2665 modul, aset `dist/` terbentuk |
| **E2E Tests** | `npm run test:e2e` | `PASS` | 4/4 uji Playwright lulus (`tests/e2e/amora.spec.js`) |
| **Responsive & A11y** | `npm run test:a11y` | `PASS` | 6/6 uji Playwright + `@axe-core/playwright` lulus (`tests/e2e/a11y.spec.js`) |
| **All-in-One** | `npm run verify:all` | `PASS` | Seluruh 6 tahap di atas lulus berurutan dengan exit code 0 |

---

## Matriks Pengujian Wajib (TEST 1 – TEST 13)

| ID | Nama Pengujian | Tujuan | Perintah | Hasil | Bukti Relevan | Keterbatasan / Blocker |
|---|---|---|---|---|---|---|
| **TEST 1** | Zero Raw File Upload | Memastikan berkas bukti asli tidak diunggah ke Supabase Storage dan byte mentah tidak keluar pada permintaan jaringan saat penyegelan maupun berbagi E2EE. | `npm run test:e2e` & `npm run test:integration` | `PASS` | Intersepsi jaringan Playwright (`page.on('request')`) memverifikasi 0 permintaan ke `/storage/v1/object` dan 0 payload mengandung sentinel `RAHASIA_BERKAS_ASLI_KORBAN_TIDAK_BOLEH_TERKIRIM_998877`; `addEvidence` membuang field `rawBytes`/`fileBlob`. | Diuji pada Mode Tamu di browser preview + unit/integrasi sanitasi payload `addEvidence`. |
| **TEST 2** | SHA-256 Integrity | Memastikan hash deterministik, perubahan 1 byte terdeteksi, dan input kosong ditangani aman. | `npm run test:unit` | `PASS` | `tests/unit/crypto.test.js` memverifikasi determinisme 64-hex, perubahan 1 bit menghasilkan hash berbeda, dan `Uint8Array(0)` menghasilkan `e3b0c442...`. | Tidak ada. |
| **TEST 3** | ECDSA Digital Signature | Memastikan kunci privat `extractable: false`, verifikasi tanda tangan valid, deteksi modifikasi payload, kunci salah, mismatch fingerprint, dan rotasi kunci. | `npm run test:unit` | `PASS` | `tests/unit/crypto.test.js` memverifikasi penolakan `exportKey`, validasi tanda tangan, gagal saat payload/kunci diubah, serta pembedaan status `active` vs `rotated`. | Registri kunci diuji pada fallback lokal (bukan instance PostgreSQL lokal). |
| **TEST 4** | AES-256-GCM Encryption | Memastikan dekripsi kunci benar berhasil, kunci salah gagal, ciphertext diubah gagal, IV valid, dan tidak ada kebocoran log. | `npm run test:unit` & `npm run test:integration` | `PASS` | `crypto.test.js` + `workflows.test.js` (spy `console.log`/`warn`/`error` memastikan fragmen `#k=` dan plaintext tidak pernah dicatat). | Tidak ada. |
| **TEST 5A** | RBAC — Route Guard & Config | Memastikan matriks peran (`korban`, `pendamping`, `penyidik`, `admin`, `guest`) memblokir rute terlarang dan mengizinkan rute publik. | `npm run test:integration` & `npm run test:e2e` | `PASS` | `workflows.test.js` memverifikasi `config.roles`; `amora.spec.js` memverifikasi redirect `/app → /masuk` saat belum login serta blokir `/app/admin` & `/app/kasus-masuk` bagi `korban`/guest. | Hanya menguji konfigurasi dan guard frontend. |
| **TEST 5B** | RBAC — Supabase RLS & Trigger Enforcement | Memastikan RLS PostgreSQL dan trigger `trg_guard_profile_role_change` / `redeem_invite` menolak mutasi peran ilegal langsung di database. | *(Memerlukan Supabase lokal)* | `BLOCKED` | Migrasi SQL (`supabase/migrations/202612070001_amora_security_full.sql`) ada dan utuh, namun eksekusi langsung terhadap PostgreSQL lokal tidak dijalankan. | **Blocker:** Tidak ada instance Supabase lokal (Docker/Supabase CLI) yang berjalan di lingkungan pengujian. |
| **TEST 6** | Package Revocation & Expiration | Memastikan paket aktif dapat dibuka penerima sah, ditolak penerima tidak sah, ditolak setelah dicabut, dan ditolak setelah kedaluwarsa. | `npm run test:integration` | `PASS` | `workflows.test.js` memverifikasi `pendamping` berhasil membuka, `penyidik`/`korban` ditolak, pembukaan pasca `revokeCasePackage` ditolak (`/dicabut/i`), dan paket kedaluwarsa ditolak (`/kedaluwarsa/i`). | Pengujian dijalankan pada store lokal; RPC server `open_case_package` berstatus `BLOCKED` (lihat TEST 5B). |
| **TEST 7** | Four-Layer Verifier | Memastikan berkas utuh `PASS`, berkas dimodifikasi 1 byte `FAIL`, status OTS `confirmed` vs `pending` tidak tertukar, dan OTS opsional dilaporkan `UNAVAILABLE`. | `npm run test:unit` & `npm run test:e2e` | `PASS` | `crypto.test.js` memverifikasi parser OTS (`confirmed` blok `#876543`, `pending` dengan `blockHeight: null`, `mismatch`); `amora.spec.js` menguji alur penuh `/verifikasi` publik (utuh `PASS` → ubah 1 byte `FAIL`). | Tidak ada. |
| **TEST 8A** | Chain of Custody — Client Hash Chain | Memastikan urutan `seq`, keterkaitan `prev_hash`, penghitungan ulang `entry_hash`, deteksi entri diubah dan entri hilang. | `npm run test:unit` | `PASS` | `custody_legal_takedown.test.js` memverifikasi 3 event inti berantai utuh, mendeteksi `brokenAtSeq: 2` saat aksi diubah maupun saat entri #2 dihapus. | Pengujian trigger database `trg_block_custody_mutation` berstatus `BLOCKED` (lihat TEST 5B). |
| **TEST 9** | Takedown Tracking | Memastikan transisi status valid, penolakan lompatan ilegal, pemisahan status pengguna vs lembaga, dan tautan resmi HTTPS. | `npm run test:unit` & `npm run test:e2e` | `PASS` | `custody_legal_takedown.test.js` menolak lompatan `disusun → selesai` dan menolak `korban` mencatat `ditanggapi`; seluruh URL di `config.publicChannels` berawalan `https://`; E2E memverifikasi label `Dicatat Pengguna`. | Validitas HTTP eksternal tautan pihak ketiga tidak diuji dengan permintaan jaringan langsung di CI agar tidak rapuh terhadap rate-limit eksternal. |
| **TEST 10** | AI Privacy & Secret Hygiene | Memastikan redaksi PII sebelum AI, tanpa berkas asli, tanpa API key di frontend, output simulasi berlabel `SIMULASI`, dan korpus kosong tidak mengarang pasal. | `npm run test:unit`, `npm run test:integration`, `npm run test:e2e` | `PASS` | `security.test.js` memverifikasi redaksi Email/NIK/HP/IP/token; `workflows.test.js` memindai seluruh `src/` bebas `VITE_GROQ`/`GROQ_API_KEY`/`gsk_`; `amora.spec.js` memverifikasi label `SIMULASI` dan redaksi PII pada draf di `/app/kasus-saya`. | Pemanggilan langsung ke API Groq produksi tidak dijalankan karena tanpa kredensial produksi pada lingkungan uji. |
| **TEST 11** | Privacy & Account Deletion | Memastikan `consent_log` merekam perubahan, dialog konfirmasi hapus akun muncul, dan pembersihan lokal berjalan. | `npm run test:unit` & `npm run test:e2e` | `PASS` | `security.test.js` memverifikasi `panicWipe` membersihkan `localStorage`/`sessionStorage` (< 1000ms) dan memanggil `signOut`; `amora.spec.js` memverifikasi pencatatan `ai_redacted_analysis` ke `consent_log` dan dialog konfirmasi hapus akun. | Eksekusi RPC `delete_my_account_and_data` di database server berstatus `BLOCKED` (lihat TEST 5B). |
| **TEST 12** | UI & Navigation | Memastikan navigasi publik, rute terhapus `/transparansi` dialihkan, pendaftaran tanpa dropdown peran, mobile drawer 390px, Quick Exit non-destruktif, dan logout aman. | `npm run test:e2e` | `PASS` | `amora.spec.js` lulus 4/4 skenario penuh mencakup seluruh kontrol tersebut. | Tidak ada. |
| **TEST 13** | Responsive & Accessibility | Memastikan 0 horizontal overflow di 360px, 390px, 768px, 1024px, 1440px dan 0 pelanggaran `critical`/`serious` axe-core (WCAG 2.0/2.1 AA). | `npm run test:a11y` | `PASS` | `a11y.spec.js` lulus 6/6 pengujian setelah perbaikan 3 temuan nyata (`label-content-name-mismatch`, `aria-hidden-focus` pada mobile drawer, dan `link-in-text-block`). | Tidak ada. |

---

## Temuan Regresi yang Ditemukan & Diperbaiki Selama QA

1. **`vitest.config.js` menghalangi `npm run test:integration`**: `include` hanya menunjuk `tests/unit/**/*.test.js`. Diperbaiki dengan menambahkan `tests/integration/**/*.test.js`.
2. **Fungsi Edge legacy `supabase/functions/ai/index.ts`**: Masih memuat mode MVP yang dihapus (`hud`, `sandbox`, `trial`) tanpa autentikasi JWT. Dihapus agar hanya `supabase/functions/ai-proxy/index.ts` yang aktif.
3. **Pelanggaran WCAG AA `label-content-name-mismatch`**: Ditemukan oleh `axe-core` pada `.public-brand` dan `Dropzone.jsx`. Diperbaiki dengan menghapus `aria-label` yang bertentangan dengan teks terlihat.
4. **Pelanggaran WCAG AA `aria-hidden-focus`**: Ditemukan oleh `axe-core` pada `.mobile-drawer` di `AppLayout.jsx` saat tertutup. Diperbaiki dengan merender drawer secara kondisional hanya saat `drawerOpen === true`.
5. **Pelanggaran WCAG 1.4.1 `link-in-text-block`**: Ditemukan oleh `axe-core` pada tautan di dalam `.empty` pada `/app/kasus-saya`. Diperbaiki dengan garis bawah eksplisit (`text-decoration: underline`) di `src/styles.css`.
